import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { EXIDX } from '../lib/exercises.js'
import { lastBW, setLabel, modeOf, effortOf } from '../lib/history.js'
import { cap, fmtNum, fmtDate, todayISO, weekKey } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import { bwSheet, goalSheet, dayWorkoutsSheet, WorkoutRow } from '../sheets.jsx'
import LineChart from '../components/LineChart.jsx'
import Heatmap from '../components/Heatmap.jsx'
import Icon from '../components/Icon.jsx'
import Buddy from '../components/Buddy.jsx'
import { Thumb } from '../components/Media.jsx'
import BodyMap, { BodyMapLegend } from '../components/BodyMap.jsx'
import { isWork } from '../lib/tech.js'
import { loadOfWorkouts, rankOf, MUSCLE_NAME } from '../lib/muscles.js'
import { bodyOf } from '../lib/profile.js'
import { pregOf } from '../lib/pregnancy.js'
import { e1rmSeries, best1RM } from '../lib/onerm.js'
import {
  hasEffort, displayScale, scaleName, toScale, avgRir, effortSummary, effortWeeks,
  effortHistogram, isHardSet, HARD_RIR
} from '../lib/effort.js'
import { Button, Segmented, Switch, Row, optionSheet } from '../components/ui.jsx'
import { MeasuresCard, PhotosCard, BalanceCard, RecapCard, BarRow, signed } from './StatsExtras.jsx'

// Which muscles the training in a window actually hit, and which ones it keeps missing.
// Shading is relative within the window (lib/muscles.js).
function MuscleBalance({ S }) {
  const [win, setWin] = useState(7)
  const [hard, setHard] = useState(false)
  const [sel, setSel] = useState(null)
  const now = Date.now()
  const inWin = S.workouts.filter(w =>
    win === 0 ? true
      : win === 7 ? weekKey(w.d, S.weekStart) === weekKey(todayISO(), S.weekStart)
        : (w.start || new Date(w.d).getTime()) > now - win * 86400000)
  // Counting only the sets taken near failure turns the map from "where did the volume go"
  // into "where did the stimulus go". Offered only when the window holds ratings at all, since
  // with none the hard map would just be empty and read as "you trained nothing".
  const rated = inWin.some(w => w.entries.some(e => e.sets.some(s => s.done && isHardSet(s))))
  const on = hard && rated
  const load = loadOfWorkouts(inWin, on ? isHardSet : null)
  const { worked, missed } = rankOf(load)
  const max = worked.length ? load[worked[0]] : 0
  const sets = m => Math.round((load[m] || 0) * 10) / 10

  return <section className="card">
    <h2>{t('What you trained')}</h2>
    <Segmented className="seg-range" value={win} onChange={v => { setWin(v); setSel(null) }}
      options={[{ value: 7, label: t('Week') }, { value: 30, label: t('Month') }, { value: 90, label: t('3 mo') }, { value: 0, label: t('All') }]} />
    {inWin.length ? <>
      <p className="muted" style={{ margin: '14px 0', minHeight: 22 }}>{sel
        ? t(MUSCLE_NAME[sel]) + ', ' + (sets(sel) ? t('{0} sets', sets(sel)) : on ? t('no hard sets') : t('not trained'))
        : missed.length ? '' : on ? t('Every muscle group got at least one hard set in this period.') : t('Every muscle group got some work in this period.')}</p>
      <BodyMap className="tappable" load={load} body={bodyOf(S)} selected={sel} onMuscle={m => setSel(s => (s === m ? null : m))} />
      <BodyMapLegend />
      <div className="mrows">{worked.slice(0, 5).map(m => <BarRow key={m} name={t(MUSCLE_NAME[m])} value={t('{0} sets', sets(m))} pct={load[m] / max * 100} color={on ? 'var(--hard)' : undefined} />)}</div>
      {missed.length > 0 && <>
        <p style={{ fontWeight: 600, margin: '20px 0 10px' }}>{on ? t('No hard sets in this period') : t('Not trained yet')}</p>
        <div className="mchips">{missed.map(m => <span key={m} className="mchip">{t(MUSCLE_NAME[m])}</span>)}</div>
      </>}
      {rated && <Row className="edge" icon="flame" title={t('Only hard sets')}><Switch checked={on} onChange={v => { setHard(v); setSel(null) }} /></Row>}
    </> : <div className="empty"><Buddy kind="legs" mood="rest" size={130} />{t('No workouts in this period yet.')}</div>}
  </section>
}

// How hard the training was, the half of the picture a volume chart cannot show. Everything
// is computed in RIR (lib/effort.js) and converted to whichever scale this profile reads.
// Rating is optional, so the count of rated sets always stands beside the average.
function EffortCard({ S }) {
  const [win, setWin] = useState(90)
  const kind = displayScale(S)
  const hd = scaleName(kind)
  const sum = effortSummary(S, win)
  const hist = effortHistogram(S, win)
  const maxBin = Math.max(1, ...hist.map(b => b.n))
  // The week's set count rides along in the tooltip, because the pair is the reading:
  // volume up with effort up is fatigue piling up, volume up with effort flat is adaptation.
  const pts = effortWeeks(S, win).map(w => ({ t: w.t, y: toScale(kind, w.rir), note: t('{0} sets', w.sets) }))
  // Bins run hardest-first in both scales: RIR 0 and RPE 10 are the same set.
  const binLabel = b => kind === 'rpe' ? (b.tail ? '≤6' : String(10 - b.rir)) : (b.tail ? b.rir + '+' : String(b.rir))

  return <section className="card">
    <h2>{t('How hard you train')}</h2>
    <Segmented className="seg-range" value={win} onChange={setWin}
      options={[{ value: 30, label: t('Month') }, { value: 90, label: t('3 mo') }, { value: 365, label: t('Year') }, { value: 0, label: t('All') }]} />
    {sum.rated === 0 ? <p className="empty">{t('No rated sets in this period.')}</p> : <>
      <div className="row between effn">
        <p><span className="stat-v">{sum.avg == null ? '–' : fmtNum(toScale(kind, sum.avg))}</span>{kind === 'rpe' ? t('RPE on average') : t('reps left, on average')}</p>
        <p><span className="stat-v">{sum.hardPct == null ? '–' : Math.round(sum.hardPct * 100) + '%'}</span>{t('hard sets')}</p>
      </div>
      <div className="hist">{hist.map(b => <div key={b.rir}>
        <span className="small">{b.n ? Math.round(b.pct * 100) + '%' : ''}</span>
        <i style={{ height: Math.max(6, b.n / maxBin * 96) + 'px', background: b.rir <= HARD_RIR ? 'var(--hard)' : 'var(--surface-3)' }} />
        <b>{binLabel(b)}</b></div>)}</div>
      <p className="small muted" style={{ textAlign: 'center', marginTop: 8 }}>{t('{0}, {1} of {2} sets rated', hd, sum.rated, sum.done)}</p>
      {effortOf(S) === 'none' && <p className="progline warn">{t('Effort per set is switched off — turn it on in Settings to keep rating.')}</p>}
      {pts.length > 1 && <>
        <p style={{ fontWeight: 600, margin: '20px 0 10px' }}>{t('Week by week')}</p>
        <div className="chart"><LineChart points={pts} h={140} unit={hd} color="var(--hard)" invert={kind === 'rir'} /></div>
      </>}
    </>}
  </section>
}

let lastTab = 'progress'   // coming back from a workout lands on the tab you left

// Stats = the analytics hub: all charts, progress and history live here.
export default function Stats() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const [tab, setTab] = useState(lastTab)
  const pick = v => { lastTab = v; setTab(v) }
  const empty = !S.workouts.length
  return <div className="col">
    <div className="hdr" style={{ marginTop: 0 }}><h1>{t('Stats')}</h1>
      <button className="iconbtn" onClick={() => nav('/history')} aria-label={t('History')}><Icon name="history" /></button></div>
    <Segmented value={tab} onChange={pick} options={[{ value: 'progress', label: t('Progress') }, { value: 'muscles', label: t('Muscles') }, { value: 'body', label: t('Body') }]} />
    {tab === 'body' ? <BodyTab S={S} />
      : empty ? <section className="hero full sky" style={{ minHeight: 440 }}>
        <Buddy kind="legs" mood="rest" /><h2 style={{ fontSize: 34, textWrap: 'balance' }}>{t('Your first workout starts the chart')}</h2>
        <div className="stack"><Button variant="primary" onClick={() => nav('/home')}>{t('Let’s go')}</Button></div></section>
        : tab === 'muscles' ? <><MuscleBalance S={S} />{hasEffort(S) && <EffortCard S={S} />}</>
          : <>
            <ExerciseProgress S={S} />
            <RecapCard S={S} />
            <BalanceCard S={S} />
            <section className="card"><h2>{t('Last 12 months')}</h2>
              <Heatmap S={S} onDay={iso => dayWorkoutsSheet(iso, S.workouts.filter(w => w.d === iso))} /></section>
            <section className="sect-b"><h2 className="h sect-h">{t('Latest workouts')}</h2>
              {[...S.workouts].reverse().slice(0, 4).map(w => <WorkoutRow key={w.id} w={w} onClick={() => nav('/history/' + w.id)} />)}
              <Row title={t('All workouts')} value={S.workouts.length} accessory="chevron" onClick={() => nav('/history')} /></section>
          </>}
  </div>
}

function BodyTab({ S }) {
  const [range, setRange] = useState(90)
  const now = Date.now()
  const bwPts = S.bodyweight.filter(b => range === 0 || (b.t || new Date(b.d).getTime()) > now - range * 86400000)
    .map(b => ({ t: b.t || new Date(b.d).getTime(), y: b.w, d: b.d }))
  const last = lastBW(S)
  const delta = bwPts.length > 1 ? bwPts[bwPts.length - 1].y - bwPts[0].y : null
  return <>
    <section className="card">
      <div className="row between"><h2 style={{ margin: 0 }}>{t('Body weight')}</h2>
        <div className="row" style={{ gap: 8 }}><Button size="sm" onClick={goalSheet}>{t('Goal')}</Button><Button size="sm" variant="ink" icon="plus" onClick={() => bwSheet()}>{t('Log')}</Button></div></div>
      {last ? <>
        <div className="bigrow"><p><span className="d">{fmtNum(last.w)}</span> {S.unit}</p>
          <p><span className="muted small">{fmtDate(last.d, true)}</span>{S.targetW ? t('Goal {0}', fmtNum(S.targetW) + ' ' + S.unit) : delta != null && signed(delta) + ' ' + S.unit}</p></div>
        <Segmented className="seg-range" value={range} onChange={setRange}
          options={[{ value: 30, label: t('Month') }, { value: 90, label: t('3 mo') }, { value: 365, label: t('Year') }, { value: 0, label: t('All') }]} />
        <div className="chart"><LineChart points={bwPts} h={170} unit={S.unit} goal={S.targetW} /></div></>
        : <div className="empty"><Icon name="scale" style={{ fontSize: 40, margin: '0 auto 10px' }} />{t('Your first weigh-in starts the chart')}</div>}
    </section>
    <MeasuresCard S={S} />
    <PhotosCard />
  </>
}

function ExerciseProgress({ S }) {
  const [exId, setExId] = useState(null)
  const [exMetric, setExMetric] = useState('top')
  const kind = displayScale(S)
  const hd = scaleName(kind)
  const exHist = [...new Set(S.workouts.flatMap(w => w.entries.map(e => e.id)))].filter(id => EXIDX[id]).sort((a, b) => EXIDX[a].n < EXIDX[b].n ? -1 : 1)
  const curEx = exId && exHist.includes(exId) ? exId : exHist[0] || null
  // How this exercise was logged most recently decides what the curve means: top weight,
  // longest hold or top speed. Sets logged in another mode lack the field and score 0, so a
  // switched exercise drops its old points instead of mixing seconds into a weight chart.
  const curMode = curEx ? (() => {
    for (let i = S.workouts.length - 1; i >= 0; i--) {
      const en = S.workouts[i].entries.find(e => e.id === curEx)
      if (en) return modeOf({ ...(en.target || {}), id: curEx })
    }
    return modeOf({ id: curEx })
  })() : 'reps'
  const curCardio = curMode === 'cardio'
  const curTimed = curMode === 'time'
  const metric = s => curCardio ? (s.speed || 0) : curTimed ? (s.sec || 0) : (s.w || 0)
  const exUnit = curCardio ? 'km/h' : curTimed ? 's' : S.unit
  let exPts = [], exBest = 0
  if (curEx) {
    S.workouts.forEach(w => {
      const en = w.entries.find(e => e.id === curEx)
      if (en) { const mx = Math.max(0, ...en.sets.filter(isWork).map(metric), curCardio || curTimed ? 0 : (en.topW || 0)); if (mx > 0) { exPts.push({ t: w.start, y: mx, d: w.d, sets: en.sets.filter(isWork), target: en.target }); if (mx > exBest) exBest = mx } }
    })
  }
  // Estimated 1RM (issue #18) — only reps-mode training produces one, so cardio and timed
  // work simply have no points and the toggle stays hidden.
  const e1Pts = curEx ? e1rmSeries(S, curEx) : []
  const e1Best = curEx ? best1RM(S, curEx) : null
  const showE1 = e1Pts.length > 0 && !pregOf(S)   // no max estimates in pregnancy
  // Effort on this exercise, per session. It rides on the top-set curve as well as having a
  // curve of its own, because the two only mean something together: the same weight moved
  // with more left in the tank is progress a weight-only chart draws as a flat line.
  const exRir = exPts.map(p => avgRir(p.sets))
  const showEff = exRir.filter(v => v != null).length >= 3
  const effPts = exPts.map((p, i) => (exRir[i] == null ? null : { t: p.t, y: toScale(kind, exRir[i]), d: p.d })).filter(Boolean)
  const onE1 = showE1 && exMetric === 'e1rm'
  const onEff = showEff && exMetric === 'effort'
  const topPts = exPts.map((p, i) => ({
    t: p.t, y: p.y, d: p.d,
    // 0 RIR (nothing left) is a full dot, 4+ a faint one; unrated sessions keep the plain line.
    m: exRir[i] == null ? null : 1 - Math.min(4, Math.max(0, exRir[i])) / 4,
    note: exRir[i] == null ? undefined : hd + ' ' + fmtNum(toScale(kind, exRir[i]))
  }))
  const exOpts = [{ value: 'top', label: t('Top set') }]
  if (showE1) exOpts.push({ value: 'e1rm', label: t('Est. 1RM') })
  if (showEff) exOpts.push({ value: 'effort', label: t('Effort') })

  if (!curEx) return null
  const pts = onEff ? effPts : onE1 ? e1Pts.map(p => ({ t: p.t, y: p.y, d: p.d })) : topPts
  const unit = onEff ? hd : onE1 ? S.unit : exUnit
  const top = onEff ? null : onE1 ? e1Best?.est : exBest
  const lastP = pts[pts.length - 1], delta = pts.length > 1 ? lastP.y - pts[0].y : null
  return <section className="card">
    <button className="expick" onClick={() => optionSheet({ title: t('Exercise'), value: curEx, onChange: setExId, options: exHist.map(id => ({ value: id, label: EXIDX[id].n, media: <Thumb ex={EXIDX[id]} /> })) })}>
      <Thumb ex={EXIDX[curEx]} /><span className="exn">{cap(EXIDX[curEx].n)}</span><Icon name="chevronDown" /></button>
    {lastP ? <>
      <div className="bigrow"><p><span className="d">{curTimed && !onEff ? Math.round(lastP.y) : fmtNum(lastP.y)}</span> {unit}</p>
        <p><span className="muted small">{fmtDate(lastP.d, true)}</span>{delta != null && t('{0} since {1}', signed(Math.round(delta * 10) / 10), fmtDate(pts[0].d))}</p></div>
      {exOpts.length > 1 && <Segmented className="seg-range" value={onEff ? 'effort' : onE1 ? 'e1rm' : 'top'} onChange={setExMetric} options={exOpts} />}
      <div className="chart"><LineChart points={pts} h={170} unit={unit} color={onEff ? 'var(--hard)' : undefined} invert={onEff && kind === 'rir'} /></div>
      {top > 0 && <p className="exbest"><Icon name="trophy" className="cup" />{t('Best')} {fmtNum(top)} {unit}{onE1 && ', ' + t('estimated from {0}', fmtNum(e1Best.w) + ' ' + S.unit + ' × ' + e1Best.r)}</p>}
      {exPts.slice(-3).reverse().map((p, i) => <div key={i} className="exlog"><span className="muted">{fmtDate(p.d)}</span><span>{p.sets.map(s => setLabel(curEx, s, p.target, { effort: false })).join(', ')}</span></div>)}
    </> : <p className="empty">{t('No data yet')}</p>}
  </section>
}
