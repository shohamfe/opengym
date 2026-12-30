import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { foldNav } from '../lib/nav.js'
import { useStore } from '../store/useStore.js'
import { effectiveRoutine, streakWeeks, lastBW, workoutVolume, setsDone } from '../lib/history.js'
import { fmtNum, todayISO, isoOf, weekKey, startOfWeek, exCount, DAYN, DAYS } from '../lib/format.js'
import { t, dateLocale } from '../lib/i18n.js'
import { bwSheet, dayOverrideSheet, calendarSheet, startFlow, loadStarterPlan } from '../sheets.jsx'
import { loadOfWorkouts, rankOf, MUSCLE_NAME } from '../lib/muscles.js'
import { kindOf, kindOfWorkout, muscleColor, KINDS, KIND_NAME } from '../lib/kind.js'
import { fitTitle } from '../lib/fit.js'
import { bodyOf } from '../lib/profile.js'
import Icon from '../components/Icon.jsx'
import Buddy, { Face } from '../components/Buddy.jsx'
import BodyMap from '../components/BodyMap.jsx'
import { Button } from '../components/ui.jsx'
import { PregLine } from '../components/Pregnancy.jsx'

const MINOR = ['serratus', 'obliques', 'adductors', 'hip-flexors', 'tibialis', 'forearm']
const short = v => (v >= 10000 ? fmtNum(Math.round(v / 100) / 10) + 'k' : fmtNum(v))
const volOf = ws => ws.reduce((v, w) => v + (w.vol ?? workoutVolume(w)), 0)
const list = names => names.length > 1 ? t('{0} and {1}', names.slice(0, -1).join(', '), names[names.length - 1]) : names[0]

export default function Home() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const today = todayISO()
  const [sel, setSel] = useState(today)
  const [msel, setMsel] = useState(null)
  if (!S.routines.length && !S.workouts.length && !S.active) return <NoPlan />

  const start = startOfWeek(new Date(), S.weekStart)
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return isoOf(d) })
  const wOf = iso => S.workouts.findLast(w => w.d === iso)
  const day = new Date(sel + 'T12:00:00')

  // this week: what it trained, how much, against last week
  const wk = weekKey(today, S.weekStart)
  const mine = S.workouts.filter(w => weekKey(w.d, S.weekStart) === wk)
  const prev = new Date(start); prev.setDate(prev.getDate() - 7)
  const vol = volOf(mine), prevVol = volOf(S.workouts.filter(w => w.d >= isoOf(prev) && w.d < week[0]))
  const pct = vol && prevVol ? Math.round((vol - prevVol) / prevVol * 100) : null
  const planned = Object.keys(S.week).filter(k => S.week[k]).length
  const load = loadOfWorkouts(mine)
  const colors = Object.fromEntries(Object.keys(load).map(m => [m, muscleColor(m)]))
  // small helper muscles (serratus, shins…) rarely get direct work; naming them first is noise
  const missed = rankOf(load).missed.filter(m => !MINOR.includes(m))
  const sets = msel && Math.round(load[msel] || 0)
  const bw = lastBW(S)
  const toGo = bw && S.targetW ? Math.abs(S.targetW - bw.w) : null

  return <div className="col">
    <div className="hdr" style={{ marginTop: 0 }}>
      <div><h1>{t(DAYN[day.getDay()])}</h1><div className="sub">{day.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' })}</div></div>
      <div className="row" style={{ gap: 8 }}>
        <button className="streak" aria-label={t('{0} week streak', streakWeeks(S))} onClick={() => calendarSheet()}><Icon name="flame" />{streakWeeks(S)}</button>
        <button className="iconbtn" onClick={() => nav('/settings')} aria-label={t('Settings')}><Icon name="gear" /></button>
      </div>
    </div>
    <PregLine ask />

    <div className="week">{week.map(iso => {
      const d = new Date(iso + 'T12:00:00'), w = wOf(iso), r = effectiveRoutine(S, iso)
      const kind = w ? kindOfWorkout(w, S) : r ? kindOf(r) : null
      const moved = !w && S.dayPlan[iso] !== undefined
      return <button key={iso} className={'wday' + (w ? ' done' : '') + (iso === today ? ' today' : '') + (kind ? ' k-' + kind : '')} aria-pressed={iso === sel}
        aria-label={t(DAYN[d.getDay()]) + ' ' + d.getDate() + ', ' + t(w ? 'Done' : moved ? 'Moved' : r ? 'Planned' : 'Rest')} onClick={() => setSel(iso)}>
        <span className="lbl">{t(DAYS[d.getDay()])}</span><span className="d">{d.getDate()}</span>
        {w ? <Face /> : <i className={kind ? 'dot' : ''} />}
      </button>
    })}</div>

    <DayCard key={sel} iso={sel} w={wOf(sel)} />

    <section className="card">
      <h2>{t('Muscles this week')}</h2>
      <p className="muted" style={{ margin: '-6px 0 14px', minHeight: 22 }}>{msel
        ? t(MUSCLE_NAME[msel]) + ', ' + (sets ? t(sets === 1 ? '{0} set' : '{0} sets', sets) : t('not trained yet this week'))
        : !mine.length ? t('Nothing yet. Your first workout colours it in.')
          : missed.length ? t('Still to come: {0}', list(missed.slice(0, 3).map(m => t(MUSCLE_NAME[m])))) : t('Every muscle trained')}</p>
      <BodyMap className="tappable" colors={colors} body={bodyOf(S)} selected={msel} onMuscle={m => setMsel(x => (x === m ? null : m))} />
      <div className="legend">{KINDS.map(k => <span key={k} style={{ opacity: Object.values(colors).includes(`var(--${k})`) ? 1 : .45 }}><i style={{ background: `var(--${k})` }} />{t(KIND_NAME[k])}</span>)}</div>
    </section>

    <div className="duo">
      <section className="card">
        <p className="cap">{t('Body weight')}</p>
        {bw ? <>
          <button className="bwn" onClick={() => bwSheet()} aria-label={t('Log body weight')}><span className="d">{fmtNum(bw.w)}</span> {S.unit}</button>
          <p className="muted small">{toGo == null ? '' : toGo < 0.05 ? t('Goal reached') : t('{0} to your goal', fmtNum(toGo) + ' ' + S.unit)}</p>
          <Nudge w={bw.w} />
        </> : <Button size="sm" icon="plus" onClick={() => bwSheet()}>{t('Log')}</Button>}
      </section>
      <button className="card sky" onClick={() => nav('/stats')}>
        <span className="cap">{t('Lifted this week')}</span>
        <span><span className="d">{short(vol)}</span> {S.unit}</span>
        <span className="small">{planned ? t('{0} of {1} workouts', mine.length, planned) : t(mine.length === 1 ? '{0} workout' : '{0} workouts', mine.length)}
          {pct != null && <><br />{t('{0} vs last week', (pct > 0 ? '+' : '') + pct + '%')}</>}</span>
        <span className="ticks" aria-hidden="true">{Array.from({ length: Math.max(planned, mine.length, 1) }, (_, i) => <i key={i} className={i < mine.length ? 'on' : ''} />)}</span>
      </button>
    </div>
  </div>
}

// ±0.1 on the last weight, saved as today's.
function Nudge({ w }) {
  const update = useStore(s => s.update)
  const go = d => update(s => {
    const iso = todayISO(), n = Math.round((w + d) * 10) / 10, b = s.bodyweight.find(x => x.d === iso)
    if (b) { b.w = n; b.t = Date.now() } else { s.bodyweight.push({ d: iso, w: n, t: Date.now() }); s.bodyweight.sort((a, c) => (a.d < c.d ? -1 : 1)) }
  })
  return <div className="nudge">
    <button aria-label={t('Lower weight')} onClick={() => go(-0.1)}><Icon name="minus" /></button>
    <button aria-label={t('Raise weight')} onClick={() => go(0.1)}><Icon name="plus" /></button>
  </div>
}

// The selected day: what is planned, running or done, and the one thing to do about it.
function DayCard({ iso, w }) {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const today = todayISO(), now = iso === today
  const running = now && S.active
  const r = effectiveRoutine(S, iso)
  const change = <button className="rbtn" aria-label={t('Change this day')} onClick={() => dayOverrideSheet(iso)}><Icon name="pencil" /></button>
  const start = (label, go) => <Button variant="primary" onClick={go}>{label}</Button>

  let kind, mood = 'open', title, sub = [], foot
  if (running) {
    kind = kindOfWorkout(S.active, S); title = S.active.name
    const all = S.active.entries.flatMap(e => e.sets)
    sub = [t('{0} sets', all.filter(s => s.done).length + '/' + all.length)]
    foot = start(t('Resume'), () => foldNav('/workout'))
  } else if (w) {
    kind = kindOfWorkout(w, S); mood = 'cheer'; title = w.name
    const min = Math.round((w.end - w.start) / 60000), n = setsDone(w)
    sub = [...(min > 0 ? [min + ' ' + t('min')] : []), t(n === 1 ? '{0} set' : '{0} sets', n)]
    foot = <><button className="note" onClick={() => nav('/history/' + w.id)}>{w.vol > 0 ? t('Done. {0} lifted', fmtNum(Math.round(w.vol)) + ' ' + S.unit) : t('Done')}<Icon name="chevronRight" /></button>
      {now && <button className="rbtn" aria-label={t('Start workout')} onClick={() => nav('/workout')}><Icon name="plus" /></button>}</>
  } else if (r) {
    kind = kindOf(r); title = r.name
    // how long this one took you lately
    const took = S.workouts.filter(x => x.routineId === r.id && x.end - x.start >= 60000).slice(-5).map(x => (x.end - x.start) / 60000).sort((a, b) => a - b)
    sub = [exCount(r.ex.length), ...(took.length ? [t('about {0} min', Math.max(5, Math.round(took[took.length >> 1] / 5) * 5))] : [])]
    foot = now && r.ex.length ? <>{start(t('Start workout'), () => startFlow(r.id))}{change}</>
      : <><span className="note">{now ? t('No exercises yet') : iso < today ? t('Missed') : t('Planned for {0}', t(DAYN[new Date(iso + 'T12:00:00').getDay()]))}</span>{change}</>
  } else {
    mood = 'rest'; title = (S.offDays || []).includes(iso) ? t('Day off') : t('Rest day')
    let next = null
    for (let i = 1; i <= 7 && !next; i++) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + i); const x = effectiveRoutine(S, isoOf(d)); if (x) next = [x, d] }
    kind = next ? kindOf(next[0]) : 'pull'
    if (next) sub = [t('Next: {0}', next[0].name), t(DAYN[next[1].getDay()])]
    foot = <>{now ? start(t('Train anyway'), () => nav('/workout')) : <span className="note" />}{change}</>
  }
  return <section className={'hero' + (mood === 'rest' ? ' off' : ' k-' + kind)}>
    <div className="txt"><h2 style={{ fontSize: fitTitle(title, 176, 54, 3) }}>{title}</h2><p>{sub.map((x, i) => <span key={i}>{x}</span>)}</p></div>
    <Buddy kind={kind} mood={mood} />
    <div className="foot">{foot}</div>
  </section>
}

function NoPlan() {
  const nav = useNavigate()
  return <div className="col firstrun">
    <div className="hdr" style={{ marginTop: 0 }}><h1>{t('Let’s make a plan')}</h1><button className="iconbtn" onClick={() => nav('/settings')} aria-label={t('Settings')}><Icon name="gear" /></button></div>
    <PregLine ask />
    <section className="hero full k-push">
      <Buddy kind="push" />
      <p>{t('Three days a week is a solid start. You can change everything later.')}</p>
      <div className="stack"><Button variant="primary" onClick={loadStarterPlan}>{t('Use Push / Pull / Legs')}</Button><Button className="glass" onClick={() => nav('/plan')}>{t('Build my own')}</Button>
        <Button className="ghost" onClick={() => startFlow(null)}>{t('Just start a workout')}</Button></div>
    </section>
  </div>
}
