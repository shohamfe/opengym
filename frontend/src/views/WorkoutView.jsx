import { useParams, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, dateLocale } from '../lib/i18n.js'
import { back } from '../lib/nav.js'
import { cap, fmtNum } from '../lib/format.js'
import { exOr, EXIDX } from '../lib/exercises.js'
import { setLabel, modeOf, isBw, fmtSec, EFFORT } from '../lib/history.js'
import { kindOfWorkout, muscleColor } from '../lib/kind.js'
import { pregOf } from '../lib/pregnancy.js'
import { loadOfWorkouts } from '../lib/muscles.js'
import { bodyOf } from '../lib/profile.js'
import { techBadge, techName, partsOf } from '../lib/tech.js'
import { wStats, confirmSheet, exerciseDetailSheet } from '../sheets.jsx'
import { Thumb } from '../components/Media.jsx'
import Head from '../components/Head.jsx'
import Buddy from '../components/Buddy.jsx'
import BodyMap from '../components/BodyMap.jsx'
import { Button, Row, Switch } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'

const done = e => e.sets.filter(s => s.done)
const nameOf = (e, ex) => EXIDX[e.id]?.n || e.n || ex.n
// No per-set PR data: mark the first set at the top weight of a PR exercise (reps mode only).
const prSet = (w, e, mode, sets) => {
  if (mode !== 'reps' || !w.prs?.includes(e.id)) return -1
  const top = Math.max(...sets.map(s => s.w || 0))
  return top > 0 ? sets.findIndex(s => (s.w || 0) === top) : -1
}


function ExerciseView({ w, e, close }) {
  const S = useStore(s => s.S)
  const hold = !!(S.workouts.find(x => x.id === w.id)?.entries.find(x => x.id === e.id) || e).hold
  const ex = exOr(e.id), sets = done(e)
  const mode = modeOf({ ...e.target, id: e.id })
  const bw = mode === 'reps' && isBw({ ...e.target, id: e.id })
  const top = prSet(w, e, mode, sets)
  // [number, unit] pairs; the belt or the bar only shows when there is one
  const load = s => (s.w > 0 || (mode === 'reps' && !bw) ? [[(bw ? '+' : '') + fmtNum(s.w || 0), S.unit]] : [])
  const vals = s => mode === 'cardio' ? [[fmtNum(s.min || 0), t('min')], [fmtNum(s.speed || 0), 'km/h']]
    : mode === 'time' ? [[fmtSec(s.sec), ''], ...load(s)]
      : [...load(s), [fmtNum(s.r || 0), t('reps')]]
  const Vals = ({ s }) => vals(s).map(([v, u], i) => <span key={i} className="sv"><b className="d">{v}</b> {u}</span>)
  return <>
    <h3 className="exn" dir="auto">{cap(nameOf(e, ex))}</h3>
    {sets.length ? <div className={'card setcard k-' + kindOfWorkout(w, S)}>
      {sets.map((s, i) => {
        const eff = s.rir != null ? 'rir' : s.rpe != null ? 'rpe' : null
        const parts = partsOf(s)
        return <div key={i} className="wset">
          <div className="setline">
            <span className={'badge' + (s.tech === 'warmup' ? '' : ' c')} {...(s.tech ? { role: 'img', 'aria-label': techName(s.tech) } : {})}>{techBadge(s) || sets.slice(0, i + 1).filter(x => x.tech !== 'warmup').length}</span>
            <Vals s={s} />
            {i === top && <Icon name="trophy" className="cup" aria-label="PR" />}
          </div>
          {parts.map((p, j) => <div key={j} className="setline sub"><span className="badge" aria-hidden="true">+</span><Vals s={p} /></div>)}
          {(eff || s.tech || s.partials > 0 || Array.isArray(s.lr)) && <p className="small muted">{[
            s.tech && techName(s.tech), eff && EFFORT[eff].hd + ' ' + fmtNum(s[eff]), Array.isArray(s.lr) && `L${s.lr[0]} R${s.lr[1]}`,
            s.partials > 0 && t('+{0} partial reps', s.partials)].filter(Boolean).join(', ')}</p>}
        </div>
      })}
    </div> : <div className="empty">{t('No sets logged')}</div>}
    <div className="sect-b">
      {mode === 'reps' && sets.length > 0 && <Row icon="hold" title={t('Same weight next time')}><Switch checked={hold} onChange={v => useStore.getState().update(s => {
        const en = s.workouts.find(x => x.id === w.id)?.entries.find(x => x.id === e.id)
        if (en) en.hold = v || undefined
      })} /></Row>}
      {EXIDX[e.id] && <Row icon="info" title={t('How to do it')} accessory="chevron" onClick={() => { close(); exerciseDetailSheet(ex) }} />}
    </div>
  </>
}
const exerciseViewSheet = (w, e) => useUI.getState().openSheet(close => <ExerciseView w={w} e={e} close={close} />, { label: nameOf(e, exOr(e.id)) })

export default function WorkoutView() {
  const nav = useNavigate()
  const { id } = useParams()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const found = S.workouts.find(x => String(x.id) === id)
  // pregnancy: PRs stay recorded but are not shown (coach section 5.3)
  const w = found && pregOf(S) ? { ...found, prs: [] } : found
  const bk = () => back('/history')
  if (!w) return <div className="empty">
    <Buddy kind="pull" mood="rest" size={210} /><h2>{t('Workout not found')}</h2>
    <Button variant="primary" style={{ marginTop: 24 }} onClick={() => nav('/history', { replace: true })}>{t('Go to History')}</Button>
  </div>
  const clock = w.end - w.start >= 60000
  const d = new Date(w.d + 'T12:00:00'), loc = dateLocale()
  const dateLine = d.toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    + (clock ? ' · ' + new Date(w.start).toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit' }) : '')
  const prs = w.prs ? w.prs.length : 0
  const askDelete = () => confirmSheet({
    title: t('Delete this workout?'),
    message: t('{0} on {1} will be removed from your history for good.', w.name, d.toLocaleDateString(loc, { day: 'numeric', month: 'short' })),
    confirmText: t('Delete workout'), danger: true,
    onConfirm: () => { update(s => { s.workouts = s.workouts.filter(x => x.id !== w.id) }); useUI.getState().toast(t('Workout deleted')); bk() }
  })
  // the label below says what each number is
  const [[min], [sets]] = wStats(w, S.unit), vol = w.vol > 0 ? fmtNum(Math.round(w.vol)) : null
  const big = [[min, min > 0 ? t('minutes') : t('long')], [sets, t(sets === 1 ? 'set' : 'sets')], [vol, S.unit]].filter(([v]) => v != null)
  const load = loadOfWorkouts([w])
  return <>
    <Head kind={kindOfWorkout(w, S)} mood="cheer" title={w.name} sub={dateLine} onBack={bk} icon="trash" label={t('Delete workout')} onAction={askDelete}>
      <div className="fig3">{big.map(([v, l]) => <p key={l}><span className="d">{v}</span>{l}</p>)}</div>
    </Head>
    <div className="col">
      {(prs > 0 || w.bw || w.light) && <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {prs > 0 && <span className="pr"><Icon name="trophy" />{t(prs === 1 ? '{0} personal record' : '{0} personal records', prs)}</span>}
        {w.bw && <span className="tag nocap">{t('Body weight')} {fmtNum(w.bw)} {S.unit}</span>}
        {w.light && <span className="tag nocap">{t('Light session')}</span>}
      </div>}
      {w.entries.length ? <>
        <div className="sect-b">{w.entries.map((e, i) => {
          const ex = exOr(e.id), ds = done(e)
          return <button key={i} className="lrow tap exrow" onClick={() => exerciseViewSheet(w, e)}>
            <Thumb ex={ex} />
            <span className="lrow-m"><span className="lrow-t exn" dir="auto">{cap(nameOf(e, ex))}</span>
              <span className="lrow-s">{ds.length ? ds.map(s => setLabel(e.id, s, e.target, { effort: false })).join(', ') : t('No sets logged')}</span></span>
            {w.prs?.includes(e.id) && <Icon name="trophy" className="cup" aria-label={t('Personal record')} />}
            <Icon name="chevronRight" className="lrow-c" />
          </button>
        })}</div>
        <section className="card"><h2>{t('Muscles worked')}</h2><BodyMap colors={Object.fromEntries(Object.keys(load).map(m => [m, muscleColor(m)]))} body={bodyOf(S)} /></section>
      </> : <div className="empty">{t('No exercises were logged.')}</div>}
    </div>
  </>
}
