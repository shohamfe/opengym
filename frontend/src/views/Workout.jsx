import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI, armStale, cancelStale } from '../store/useUI.js'
import { exOr, machineOf, setMachine, MACHINE_INPUT } from '../lib/exercises.js'
import { effectiveRoutine, lastEntryFor, lastLine, bestWeightFor, buildSets, supersetUnits, swapConfig, unitOf, setLabel, modeOf, isBw, isPerSide, sideReps, repStep, fmtSec, EFFORT, effortOf } from '../lib/history.js'
import { cap, fmtNum, fmtDate, todayISO, exCount } from '../lib/format.js'
import { play, vibrate } from '../lib/sound.js'
import setDoneSnd from '../assets/sounds/set-done.mp3'
import exDoneSnd from '../assets/sounds/exercise-done.mp3'
import { t } from '../lib/i18n.js'
import { foldNav } from '../lib/nav.js'
import Media, { Thumb, preload3D } from '../components/Media.jsx'
import { startFlow, exercisePicker, exConfigSheet, exerciseDetailSheet, finishWorkout, confirmSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import Buddy from '../components/Buddy.jsx'
import Kit from '../components/Kit.jsx'
import Effort, { asksEffort } from '../components/Effort.jsx'
import { Button, NumberField, Switch, Stepper, Row } from '../components/ui.jsx'
import { nextPrescription, applyPrescription, defaultIncrement, sessionsFor } from '../lib/progression.js'
import { readyForHarder, EASY_REPS } from '../lib/extras.js'
import { pregOf } from '../lib/pregnancy.js'
import { PgBadge, pregnancySheet, PregLine, GentleTip } from '../components/Pregnancy.jsx'
import { TECH, TECH_IDS, PARTS_TECH, techBadge, techName, nextPart, nextPartW, warmupSet, warmupW, backoffW, myoW, MYO_REPS, MYO_MINI, MYO_SEED, maxParts } from '../lib/tech.js'
import { stepsOf, stepDone, openStep, exDone, tick, nextUp } from '../lib/steps.js'
import { kindOf, kindOfWorkout } from '../lib/kind.js'
import { fitTitle } from '../lib/fit.js'
import { puff } from '../lib/celebrate.js'
import { clock, useElapsed } from '../lib/clock.js'

// The exercise's weight step: what a computed warm-up / back-off / myo / drop weight snaps to.
const stepOf = (e, unit) => (e.target?.inc > 0 ? e.target.inc : defaultIncrement(e.id, unit))
const isWarm = x => x.tech === 'warmup'
const modeFor = e => modeOf({ ...(e.target || {}), id: e.id })
const sheet = (render, label) => useUI.getState().openSheet(render, { label })
const machineSheet = ex => sheet(close => <MachineSheet ex={ex} close={close} />, t('Machine number'))
function MachineSheet({ ex, close }) {
  const { S, update } = useStore.getState()
  const [v, setV] = useState(S.machines?.[ex.id] ?? '')
  return <form onSubmit={e => { e.preventDefault(); update(s => setMachine(s, ex.id, v)); close() }}>
    <h3>{t('Machine number')}</h3>
    <p className="muted" style={{ padding: '0 8px' }}>{ex.n.replace(/^./, c => c.toUpperCase())}</p>
    <input {...MACHINE_INPUT} className="input macin" autoFocus placeholder="12A" aria-label={t('Machine number')} value={v} onChange={e => setV(e.target.value)} />
    <Button variant="primary" type="submit">{t('Save')}</Button>
  </form>
}

/* ---------- set types ---------- */
// Turn set i into another type in place, (re)seeding its drops or mini-sets.
function setTech(e, i, id, step) {
  const x = e.sets[i]
  // undo a computed weight when leaving myo/back-off, before anything is ticked
  if (x.pre) { if (!x.done) Object.assign(x, x.pre); delete x.pre }
  if (id) x.tech = id; else delete x.tech
  if (!PARTS_TECH.includes(id)) delete x.parts
  const fresh = !x.done && !(x.parts || []).some(p => p && p.r > 0)
  if (id === 'myo' && fresh) {
    x.pre = { w: x.w, r: x.r }
    x.w = myoW(x.w, x.r, step)
    if (x.r < MYO_REPS) x.r = MYO_REPS
    x.parts = Array.from({ length: MYO_SEED }, () => ({ w: x.w, r: MYO_MINI }))
  } else if (PARTS_TECH.includes(id) && !(x.parts && x.parts.length)) x.parts = [nextPart(x, step)]
  if (id === 'backoff' && !x.done) {
    const top = e.sets.slice(0, i).filter(y => !y.tech || y.tech === 'fail').reduce((m, y) => Math.max(m, y.w || 0), 0)
    if (top > 0) { x.pre = { w: x.w, r: x.r }; x.w = backoffW(top, step) }
  }
}

// `at` = the step whose type is being changed, or null to add a set of the picked type.
function TechSheet({ entryIdx, at, onGone, close }) {
  const update = useStore(s => s.update)
  const entry = useStore(s => s.S.active?.entries[entryIdx])
  const unit = useStore(s => s.S.unit)
  const s = at && entry?.sets[at.i]
  if (!entry || (at && !s)) return null
  const step = stepOf(entry, unit)
  const mutE = fn => update(S => { fn(S.active.entries[entryIdx]) }, true)
  const cur = s ? s.tech || null : undefined
  const hasWarm = entry.sets.some(isWarm)
  const del = () => { mutE(e => { if (at.j != null) { e.sets[at.i].parts.splice(at.j, 1) } else e.sets.splice(at.i, 1) }); onGone(); close() }
  const pick = id => {
    if (at && id === cur) return close()
    // A warm-up is one set, always first: picking it adds that set and leaves the tapped one alone.
    if (id === 'warmup') { mutE(e => { e.sets.unshift(warmupSet(e.sets.find(x => !isWarm(x)) || e.sets[0], step)) }); onGone(); return close() }
    if (!at) {
      mutE(e => {
        const l = e.sets.findLast(x => !x.tech || x.tech === 'fail') || e.sets[e.sets.length - 1]
        e.sets.push({ w: l ? l.w : 0, r: l ? l.r : e.target.reps, done: false })
        if (id) setTech(e, e.sets.length - 1, id, step)
      })
      onGone(); return close()
    }
    const filled = s.done && !PARTS_TECH.includes(id) ? (s.parts || []).filter(p => p && p.r > 0).length : 0
    const apply = () => { mutE(e => setTech(e, at.i, id, step)); onGone(); close() }
    if (filled) confirmSheet({
      title: t(filled === 1 ? 'Remove 1 extra part?' : 'Remove {0} extra parts?', filled),
      message: t('Switching to {0} deletes the extra parts on this set.', id ? techName(id) : t('Normal')),
      confirmText: t('Remove parts'), danger: true, onConfirm: apply })
    else apply()
  }
  const ids = cur === 'warmup' ? [] : [null, ...TECH_IDS.filter(id => id !== 'warmup' || !hasWarm)]
  return <>
    <h3>{!at ? t('Add a set') : cur === 'warmup' ? techName('warmup') : t('Set type')}</h3>
    <div className="sect-b">
      {ids.map(id => <button key={id || 'none'} className="lrow tap" aria-pressed={cur === id} onClick={() => pick(id)}>
        <span className={'badge' + (id ? ' c' : '')}>{id ? TECH[id].b : 1}</span>
        <span className="lrow-m"><span className="lrow-t">{id ? techName(id) : t('Normal')}</span></span>
        {cur === id && <Icon name="check" className="lrow-k" />}
      </button>)}
      {s && cur !== 'warmup' && <Row icon="arrowDown" title={t('Partial reps')}>
        <Stepper decimal={false} value={s.partials || 0} onChange={n => mutE(e => { const x = e.sets[at.i]; if (n > 0) x.partials = n; else delete x.partials })} /></Row>}
      {s && isPerSide({ ...entry.target, id: entry.id }) && <Row icon="shuffle" title={t('Left / right')} value={s.lr ? s.lr.join(' / ') : undefined} accessory="chevron" onClick={() => { close(); lrSheet(entryIdx, at.i) }} />}
      {s && PARTS_TECH.includes(cur) && (s.parts || []).length < maxParts(cur) && <Row icon="plus" title={cur === 'drop' ? t('Add drop') : t('Add mini-set')}
        onClick={() => { mutE(e => { const x = e.sets[at.i]; (x.parts ||= []).push({ ...nextPart(x, step), ...(x.done && { done: false }) }) }); onGone(); close() }} />}
      {s && (at.j != null || entry.sets.length > 1) && <Row icon="trash" danger title={at.j != null ? t('Remove part') : cur === 'warmup' ? t('Remove warm-up set') : t('Delete this set')} onClick={del} />}
    </div>
  </>
}

// Each side of a per-side set, for when one arm or leg did fewer. The total stays in s.r.
function LRSheet({ entryIdx, i, close }) {
  const s0 = useStore.getState().S.active.entries[entryIdx].sets[i]
  const [lr, setLr] = useState(s0.lr || [Math.ceil((s0.r || 0) / 2), Math.floor((s0.r || 0) / 2)])
  const save = v => { useStore.getState().update(S => { const s = S.active.entries[entryIdx].sets[i]; if (v) { s.lr = v; s.r = v[0] + v[1] } else delete s.lr }); close() }
  return <>
    <h3>{t('Left / right')}</h3>
    <div className="row between" style={{ marginBottom: 10 }}><span style={{ minWidth: 70 }}>{t('Left')}</span><Stepper value={lr[0]} decimal={false} onChange={v => setLr([v, lr[1]])} /></div>
    <div className="row between" style={{ marginBottom: 16 }}><span style={{ minWidth: 70 }}>{t('Right')}</span><Stepper value={lr[1]} decimal={false} onChange={v => setLr([lr[0], v])} /></div>
    <Button variant="primary" onClick={() => save(lr)}>{t('Save')}</Button>
    {s0.lr && <><div style={{ height: 8 }} /><Button variant="ghost" onClick={() => save(null)}>{t('Same on both sides')}</Button></>}
  </>
}
const lrSheet = (entryIdx, i) => sheet(close => <LRSheet entryIdx={entryIdx} i={i} close={close} />, t('Left / right'))

/* ---------- how it went last time, and why today's numbers are what they are ---------- */
const harder = (S, e) => modeFor(e) === 'reps' && isBw({ ...(e.target || {}), id: e.id }) && !e.sets.some(s => s.w > 0) && readyForHarder(sessionsFor(S, e.id, { ...e.target, id: e.id }))
const reason = e => (e.plan && e.plan.why && e.plan.kind !== 'off' ? e.plan : null)
function LastSheet({ e, last, onSwap, close }) {
  const S = useStore(s => s.S)
  const plan = reason(e)
  // The same number the "confirm your working weight" sheet calls your best, so the two never disagree.
  const best = modeFor(e) === 'cardio' || pregOf(S) ? 0 : Math.max(bestWeightFor(S, e.id), (S.exWeights[e.id] || {}).w || 0)
  return <>
    <h3>{t('Last time')}</h3>
    {plan && <div className={'exnote why' + (plan.kind === 'deload' ? ' warn' : '')}><Icon name={plan.kind === 'up' ? 'arrowUp' : plan.kind === 'deload' ? 'arrowDown' : 'lightbulb'} /><span>{t(...plan.why)}</span></div>}
    {harder(S, e) && <div className="exnote why"><Icon name="arrowUp" /><span>{t('{0}+ reps on every set, two sessions running. Time for a harder version?', EASY_REPS)}</span>
      <Button size="xs" onClick={() => { close(); onSwap() }}>{t('Swap')}</Button></div>}
    {last && <div className="card setcard">
      <p className="muted">{fmtDate(last.d, true)}{last.hold && ', ' + t('Marked: same weight next time')}</p>
      {last.sets.map((s, i) => <div key={i} className="setline"><span className="badge">{i + 1}</span>
        <span className="d">{setLabel(e.id, s, last.target, { effort: false })}</span>
        {(s.rir ?? s.rpe) != null && <span className="tag nocap">{EFFORT[s.rir != null ? 'rir' : 'rpe'].hd} {fmtNum(s.rir ?? s.rpe)}</span>}</div>)}
    </div>}
    {best > 0 && <div className="card row between"><span className="row"><Icon name="trophy" style={{ fontSize: 24 }} />{t('Best')}</span><span><span className="d" style={{ fontSize: 28 }}>{fmtNum(best)}</span> {S.unit}</span></div>}
  </>
}

/* ---------- start chooser (no active workout) ---------- */
function StartChooser() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const todayR = effectiveRoutine(S, todayISO())
  const list = todayR ? [todayR, ...S.routines.filter(r => r !== todayR)] : S.routines
  return <div className="col">
    <div className="hdr" style={{ justifyContent: 'flex-start' }}><button className="iconbtn" aria-label={t('Back')} onClick={() => nav('/home')}><Icon name="chevronLeft" /></button><h1>{t('Start workout')}</h1></div>
    <PregLine />
    {list.map(r => <button key={r.id} className={'rtcard k-' + kindOf(r)} onClick={() => startFlow(r.id)}>
      <span className="txt"><span className="d" style={{ fontSize: fitTitle(r.name, 190, 34) }}>{r.name}</span><span>{exCount(r.ex.length)}</span></span>
      {r === todayR && <span className="pill">{t('Today')}</span>}
      <Buddy kind={kindOf(r)} />
    </button>)}
    {!list.length && <Button variant="primary" onClick={() => nav('/plan')}>{t('Build a plan first')}</Button>}
    <Button icon="shuffle" onClick={() => startFlow(null)}>{t('Freestyle workout (pick as you go)')}</Button>
  </div>
}

// "Rest 1:30. Next: barbell squat, 8 reps at 100 kg." for the workout voice.
function voiceNext(e, rest) {
  const S = useStore.getState().S
  const s = S.voice && e.sets[openStep(e)?.i]
  if (!s) return null
  const load = s.r > 0 ? (s.w > 0 ? t('{0} reps at {1}', s.r, fmtNum(s.w) + ' ' + S.unit) : t('{0} reps', s.r)) : ''
  return t('Rest {0}. Next: {1}', fmtSec(rest), exOr(e.id).n + (load ? ', ' + load : '')) + '.'
}

/* ---------- the panel ---------- */
// The two numbers of a set, by how the exercise is logged. A bodyweight set has no weight to
// type, so that number is not there until a belt weight is (issue #32).
function fields(e, s, S) {
  const mode = modeFor(e), cfg = { ...(e.target || {}), id: e.id }
  if (mode === 'cardio') return [{ f: 'min', step: 1, cap: t('minutes') }, { f: 'speed', step: 0.5, dec: true, cap: t('km/h') }]
  const bw = isBw(cfg), added = bw && (e.sets.some(x => x.w > 0) || cfg.weight > 0)
  const load = (!bw || added) && { f: 'w', step: stepOf(e, S.unit), dec: true, cap: bw ? t('{0} added', S.unit) : S.unit }
  // The reps number is the total in every mode, unilateral included: the stepper walks in twos
  // there so the number you land on splits evenly (issue #31).
  const main = mode === 'time' ? { f: 'sec', step: 5, cap: t('seconds') }
    : { f: 'r', step: repStep(cfg), cap: isPerSide(cfg) ? t('reps, {0} per side', fmtNum(sideReps(s.r))) : t('reps') }
  return [load, main].filter(Boolean)
}

function Big({ c, value, onChange }) {
  const v = value || 0, len = fmtNum(v).length
  const set = n => onChange(Math.max(0, Math.round(n * 100) / 100))
  return <div className="bign">
    <NumberField className="d" style={{ '--sz': len > 5 ? .68 : len > 4 ? .8 : 1 }} decimal={!!c.dec} value={v} onChange={onChange} aria-label={c.cap} />
    <p>{c.cap}</p>
    <div>
      <button aria-label={t('Decrease {0}', c.cap)} onClick={() => set(v - c.step)}><Icon name="minus" /></button>
      <button aria-label={t('Increase {0}', c.cap)} onClick={() => set(v + c.step)}><Icon name="plus" /></button>
    </div>
  </div>
}

// What a step is called on its chip and on the big button.
function stepNames(e) {
  let n = 0
  return stepsOf(e).map(st => {
    const s = e.sets[st.i]
    if (st.j != null) return { ...st, long: s.tech === 'drop' ? t('Drop {0}', st.j + 1) : t('Mini-set {0}', st.j + 1), b: s.tech === 'drop' ? '↓' : '+' }
    if (isWarm(s)) return { ...st, long: t('Warm-up'), b: 'W' }
    n++
    return { ...st, long: t('Set {0}', n), b: techBadge(s) }
  })
}
const stepText = (e, { i, j }) => {
  const s = j == null ? e.sets[i] : e.sets[i].parts[j], m = modeFor(e)
  return m === 'cardio' ? fmtNum(s.min || 0) + ' ' + t('min') : m === 'time' ? fmtSec(s.sec) : (s.w > 0 ? fmtNum(s.w) + '×' : '') + (s.r || 0)
}

function SetPanel({ e, idx, kind, step, setSel, onField, onTick, onTimed, next }) {
  const S = useStore(s => s.S)
  const chips = useRef(null)
  const names = stepNames(e), at = names.findIndex(x => step && x.i === step.i && x.j === step.j), me = names[at]
  const reps = modeFor(e) === 'reps', timed = modeFor(e) === 'time'
  const s = me && (me.j == null ? e.sets[me.i] : e.sets[me.i].parts[me.j])
  const done = me && stepDone(e, me)
  const types = add => sheet(close => <TechSheet entryIdx={idx} at={add ? null : me} onGone={() => setSel(null)} close={close} />, t('Set type'))
  const addSet = () => reps ? types(true) : useStore.getState().update(st => {
    const x = st.active.entries[idx], l = x.sets[x.sets.length - 1], g = x.target || {}
    x.sets.push(timed ? { sec: l ? l.sec : (g.sec || 45), w: l ? (l.w || 0) : (g.weight || 0), done: false } : { min: l ? l.min : (g.min || 20), speed: l ? l.speed : (g.speed || 8), done: false })
  }, true)
  // keep the current chip in view without moving the page
  useEffect(() => {
    const row = chips.current, c = row?.children[at]
    if (c) row.scrollTo({ left: c.offsetLeft - (row.clientWidth - c.clientWidth) / 2, behavior: 'smooth' })
  }, [at, names.length])
  const cfg = { ...(e.target || {}), id: e.id }
  const best = Math.max(bestWeightFor(S, e.id), (S.exWeights[e.id] || {}).w || 0)
  return <div className="panel">
    <div className="setchips"><div ref={chips}>{names.map((x, k) => {
      const d = stepDone(e, x), on = k === at
      return <button key={x.i + '-' + x.j} className={(on ? 'on' : d ? 'done' : '') + (x.j != null ? ' part' : '')} aria-current={on ? 'step' : undefined}
        aria-label={x.long + (d ? ', ' + t('Done') : '') + (on && reps ? ', ' + t('tap to change its type') : '')}
        onClick={() => !on ? setSel({ i: x.i, j: x.j }) : reps ? types() : e.sets.length > 1 && delSheet(idx, x.i, () => setSel(null))}>
        {x.b && (d || x.b !== 'W') && <b className="d">{x.b}</b>}{d || x.j != null ? stepText(e, x) : x.long}{on && <Icon name="chevronDown" />}</button>
    })}</div><button className="plus" aria-label={t('Add a set')} onClick={addSet}><Icon name="plus" /></button></div>
    {!me ? <>
      <div className="alldone"><Buddy kind={kind} mood="cheer" /><p className="d">{t('All sets done')}</p>
        {reps && <HoldSwitch e={e} idx={idx} />}</div>
      <Button variant="primary" onClick={next.go}>{next.label}</Button>
    </> : <>
      <div className="bigs">{fields(e, s, S).map(c => <Big key={c.f} c={c} value={s[c.f]} onChange={v => onField(me, c.f, v)} />)}</div>
      <div className="kitbox">{done && asksEffort(S, e, e.sets[me.i]) ? <Effort idx={idx} i={me.i} />
        : reps && fields(e, s, S).length > 1 && <Kit ex={exOr(e.id)} w={s.w || 0} unit={S.unit} perSide={isPerSide(cfg)} top={best} />}</div>
      <div className="row" style={{ gap: 8 }}>
        {done ? <><Button variant="primary" onClick={() => setSel(null)}>{t('Save')}</Button>
          <button className="rbtn" aria-label={t('Mark as not done')} onClick={() => onTick(me, false)}><Icon name="reset" /></button></>
          : timed ? <><Button variant="primary" icon="play" onClick={() => onTimed(me.i)}>{t('Start set')}</Button>
            <button className="rbtn" aria-label={t('{0} done', me.long)} onClick={ev => onTick(me, true, ev.currentTarget)}><Icon name="check" /></button></>
            : <Button variant="primary" icon="check" onClick={ev => onTick(me, true, ev.currentTarget)}>{t('{0} done', me.long)}</Button>}
      </div>
    </>}
  </div>
}
const delSheet = (idx, i, onGone) => sheet(close => <><h3>{t('Set {0}', i + 1)}</h3><div className="sect-b"><Row icon="trash" danger title={t('Delete this set')}
  onClick={() => { useStore.getState().update(S => { S.active.entries[idx].sets.splice(i, 1) }, true); onGone(); close() }} /></div></>, t('Set type'))

// A hit with shaky form: next time keeps this weight instead of progressing.
function HoldSwitch({ e, idx }) {
  return <div className="lrow"><Icon name="hold" className="lrow-i" /><span className="lrow-m">{t('Same weight next time')}</span>
    <Switch checked={!!e.hold} onChange={v => useStore.getState().update(S => { S.active.entries[idx].hold = v || undefined })} /></div>
}

// Between sets: how long is left, what comes next, and how hard the last one was.
function RestPanel({ timer, kind, start, asks, e, names, next }) {
  const { addRest, stopRest } = useUI.getState()
  const S = useStore(s => s.S)
  const into = useElapsed(start)
  const s = next && (next.j == null ? e.sets[next.i] : e.sets[next.i].parts[next.j])
  const sets = names.filter(x => x.j == null && !isWarm(e.sets[x.i])), at = next ? sets.findIndex(x => x.i === next.i && x.j === next.j) : -1
  const f = EFFORT[effortOf(S)]?.f
  const ask = asks.find(a => S.active.entries[a.idx]?.sets[a.i]?.[f] == null) || asks[asks.length - 1]
  const askable = ask && asksEffort(S, S.active.entries[ask.idx], S.active.entries[ask.idx]?.sets[ask.i])
  return <div className="panel dark">
    <Buddy kind={kind} mood="rest" className="on-top" />
    <div className="clip"><div className="fill" style={{ transform: `scaleY(${timer.total ? timer.left / timer.total : 0})` }} /></div>
    <div className="count"><p>{t('Rest, {0} into the workout', into)}</p><p className="d" role="timer">{clock(timer.left)}</p></div>
    {next && <div className="upnext">
      <p>{t('Next: {0}', at < 0 ? next.long : t('Set {0} of {1}', at + 1, sets.length))}</p>
      <p className="d">{modeFor(e) !== 'reps' ? stepText(e, next) : s.w > 0 ? fmtNum(s.w) + ' ' + S.unit + ' × ' + s.r : t('{0} reps', s.r)}</p>
      <div>{sets.map(x => <span key={x.i} className={x.i === next.i ? 'on' : stepDone(e, x) ? 'done' : ''}>{sets.length < 6 && x.i !== next.i && stepDone(e, x) && stepText(e, x)}</span>)}</div>
    </div>}
    {askable && <Effort idx={ask.idx} i={ask.i} title={asks.length > 1 ? exOr(S.active.entries[ask.idx].id).n : undefined} />}
    <div className="row" style={{ gap: 8 }}>
      <Button aria-label={t('{0} seconds less', 15)} onClick={() => addRest(-15)}>−15</Button>
      <Button variant="primary" onClick={() => stopRest()}>{t('Next set')}</Button>
      <Button aria-label={t('{0} seconds more', 15)} onClick={() => addRest(15)}>+15</Button>
    </div>
  </div>
}
// During a timed set: the countdown. Stopping early logs what was actually held.
function WorkPanel({ work }) {
  const { finishWorkEarly, stopWork } = useUI.getState()
  return <div className="panel work">
    <div className="clip"><div className="fill" style={{ transform: `scaleY(${work.left / work.total})` }} /></div>
    <div className="count"><p>{t('Hold')}</p><p className="d" role="timer">{clock(work.left)}</p></div>
    <div className="row" style={{ gap: 8 }}><Button onClick={() => stopWork()}>{t('Cancel')}</Button><Button variant="primary" icon="check" onClick={() => finishWorkEarly()}>{t('Done')}</Button></div>
  </div>
}

/* ---------- every exercise of this workout ---------- */
function ListSheet({ onAdd, close }) {
  const A = useStore(s => s.S.active), update = useStore(s => s.update)
  if (!A) return null
  const units = supersetUnits(A.entries)
  return <>
    <h3>{A.name}</h3>
    <div className="sect-b">{A.entries.map((e, k) => <button key={k} className={'lrow tap exrow' + (k === A.cur ? ' cur' : '')} aria-current={k === A.cur || undefined} onClick={() => { update(s => { s.active.cur = k }); close() }}>
      <Thumb ex={exOr(e.id)} />
      <span className="lrow-m"><span className="exn">{cap(exOr(e.id).n)}</span><span className="dots">{e.sets.map((s, i) => <i key={i} className={s.done ? 'on' : ''} />)}</span></span>
      {unitOf(units, k).length > 1 && <Icon name="link" className="lrow-c" style={{ margin: 0 }} aria-label={t('Superset')} />}
      {exDone(e) && <Icon name="check" className="lrow-k" />}
    </button>)}
      <Row icon="plus" title={t('Add an exercise')} onClick={() => { close(); onAdd() }} /></div>
  </>
}

function MenuSheet({ e, idx, start, name, act, close }) {
  const S = useStore(s => s.S), into = useElapsed(start)
  const go = fn => () => { close(); fn() }
  return <>
    {e && <><p className="menu-t">{cap(exOr(e.id).n)}</p><div className="sect-b">
      <Row icon="shuffle" title={t('Swap exercise')} accessory="chevron" onClick={go(act.swap)} />
      <Row icon="info" title={t('How to do it')} accessory="chevron" onClick={go(() => exerciseDetailSheet(exOr(e.id)))} />
      <Row icon="gear" title={t('Exercise settings')} accessory="chevron" onClick={go(act.settings)} />
      {machineOf(S, exOr(e.id)) != null && <Row icon="machine" title={t('Machine number')} value={machineOf(S, exOr(e.id))} accessory="chevron" onClick={go(() => machineSheet(exOr(e.id)))} />}
      {modeFor(e) === 'reps' && S.active?.entries[idx] && <HoldSwitch e={S.active.entries[idx]} idx={idx} />}
    </div></>}
    <p className="menu-t">{cap(name)}, {into}</p>
    <div className="sect-b">
      {pregOf(S) && <Row icon="heart" title={t('Warning signs')} accessory="chevron" onClick={go(() => pregnancySheet(null, 'warn'))} />}
      <Row icon="plus" title={t('Add an exercise')} accessory="chevron" onClick={go(act.add)} />
      <Row icon="flag" title={t('Finish workout')} onClick={go(() => finishWorkout())} />
      <Row icon="trash" danger title={t('Discard workout')} onClick={go(act.discard)} />
    </div>
  </>
}

/* ---------- active workout ---------- */
function ActiveWorkout() {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const { startRest, stopRest } = useUI.getState()
  const timer = useUI(s => s.timer), work = useUI(s => s.work)
  const A = S.active
  const cur = Math.min(A.cur, Math.max(0, A.entries.length - 1))
  const e = A.entries[cur]
  const kind = kindOfWorkout(A, S)
  const units = supersetUnits(A.entries), unit = unitOf(units, cur)
  const [sel, setSel] = useState(null)      // a set the person tapped; null = the next one to do
  const [asks, setAsks] = useState([])      // sets since the last rest that still want an effort
  const rested = useRef(true)
  useEffect(() => { setSel(null) }, [cur])
  // the next exercise is fetched while you do this one, once its own figure is out of the way
  const after = A.entries[cur + 1]?.id
  useEffect(() => { const tm = setTimeout(() => preload3D(after, S), 1500); return () => clearTimeout(tm) }, [after])
  const step = !e ? null : sel && e.sets[sel.i] && (sel.j == null || e.sets[sel.i].parts?.[sel.j]) ? sel : openStep(e)

  const mutEntry = (idx, fn) => update(s => { fn(s.active.entries[idx]) }, true)
  // Clearing an optional field drops the key rather than storing null, so a set only carries
  // what was actually logged — in the session, in history and in a backup.
  // Blank parts still sitting on their seeded weight follow a weight change above them
  // (main 100 -> drop part 80), so the prefill never goes stale. Typed/filled parts are left alone.
  // Parts arrive with reps filled in, so "still on its seeded weight" alone decides whether one follows.
  const follow = (set, from, oldPrev, step) => {
    let po = oldPrev, pn = from < 0 ? set.w : set.parts[from].w
    for (let j = from + 1; j < (set.parts || []).length; j++) {
      const p = set.parts[j], ow = p.w
      if (p.w === nextPartW(set.tech, po, step)) p.w = nextPartW(set.tech, pn, step)
      po = ow; pn = p.w
    }
  }
  const setField = (idx, i, field, v) => mutEntry(idx, e => {
    const x = e.sets[i], old = x.w, step = stepOf(e, S.unit)
    if (v == null) delete x[field]; else x[field] = v
    if (field === 'r') delete x.lr   // a new total makes the old left/right split wrong
    if (field === 'w' && x.parts) follow(x, -1, old, step)
    // an untouched, unticked warm-up keeps tracking the first working set's weight
    const wu = e.sets.find(isWarm)
    if (field === 'w' && wu && !wu.done && x === e.sets.find(y => !isWarm(y)) && wu.w === warmupW(old, step)) wu.w = warmupW(x.w, step)
  })
  const setPart = (idx, i, j, f, v) => mutEntry(idx, e => { const x = e.sets[i], old = x.parts[j].w; x.parts[j][f] = v; if (f === 'w') follow(x, j, old, stepOf(e, S.unit)) })
  const onField = ({ i, j }, f, v) => (j == null ? setField(cur, i, f, v) : setPart(cur, i, j, f, v))
  // Swap for today only: the routine is untouched, and the old exercise's logged sets go with it.
  const swapEntry = idx => {
    const e = A.entries[idx], old = exOr(e.id)
    const go = () => {
      const p = exercisePicker(ex => exConfigSheet(ex, swapConfig(e.target || {}, old, ex), cfg => {
        p.close()
        update(s => {
          const full = { ...cfg, id: ex.id }
          const plan = nextPrescription(s, full, s.routines.find(r => r.id === s.active.routineId))
          s.active.entries[idx] = { id: ex.id, sg: s.active.entries[idx].sg, target: { ...cfg }, plan, sets: applyPrescription(buildSets(s, full), plan) }
        })
      }, null, S.routines.find(r => r.id === A.routineId)), { like: old })
    }
    if (e.sets.some(x => x.done)) confirmSheet({ title: t('Swap {0}?', old.n.replace(/^./, c => c.toUpperCase())), message: t('The sets you logged for it in this session will be dropped.'), confirmText: t('Swap'), onConfirm: go })
    else go()
  }

  // A timed set is held, not typed. The work timer records what was actually held — an early
  // finish logs 0:38 of a 0:45 target rather than crediting the full prescription — and then
  // checks the set off through the normal path, so rest, supersets and the finish prompt all
  // behave exactly as they do for a reps set.
  const startTimed = (idx, i) => {
    const e = A.entries[idx]
    useUI.getState().startWork(e.sets[i].sec || 45, exOr(e.id).n, elapsed => {
      mutEntry(idx, en => { en.sets[i].sec = elapsed })
      if (!useStore.getState().S.active.entries[idx].sets[i].done) onTick(idx, { i, j: null })
    })
  }

  // The big button: tick this step, celebrate, rest, and move on to whatever comes next.
  const onTick = (idx, st, on = true, el) => {
    mutEntry(idx, x => tick(x, st, on))
    setSel(null)
    if (!on) return
    const es = useStore.getState().S.active.entries, now = es[idx]
    vibrate(30)
    armStale()
    const next = nextUp(es, idx, st, S.restSec), over = exDone(now)
    play(S.sound, over && next ? exDoneSnd : setDoneSnd)
    const ask = st.j == null && asksEffort(S, now, now.sets[st.i]) ? [{ idx, i: st.i }] : []
    setAsks(rested.current ? ask : [...asks, ...ask])
    rested.current = !next || next.rest > 0
    if (!next) { stopRest(); finishWorkout(true, { idx, i: st.i }); return }
    if (over) { vibrate([30, 50, 20]); puff(el) }
    if (next.idx !== idx) update(s => { s.active.cur = next.idx })
    if (next.rest > 0) startRest(next.rest, voiceNext(es[next.idx], next.rest)); else stopRest()
  }

  const addExercise = () => { const p = exercisePicker(ex => exConfigSheet(ex, null, cfg => { p.close(); update(s => {
    const full = { ...cfg, id: ex.id }
    const plan = nextPrescription(s, full, s.routines.find(r => r.id === s.active.routineId))
    s.active.entries.push({ id: ex.id, target: { ...cfg }, plan, sets: applyPrescription(buildSets(s, full), plan) })
    s.active.cur = s.active.entries.length - 1
  }) }, null, S.routines.find(r => r.id === A.routineId))) }
  const discard = () => confirmSheet({ title: t('Discard workout?'), message: t('The sets you logged in this session will be lost.'), confirmText: t('Discard'), danger: true, onConfirm: () => { update(s => { s.active = null }); stopRest(); cancelStale(); foldNav('/home') } })
  // Saved for next time on the routine, and on this session where the logged sets still fit.
  const settings = () => {
    const r = S.routines.find(x => x.id === A.routineId), at = r ? r.ex.findIndex(x => x.id === e.id) : -1
    exConfigSheet(exOr(e.id), at >= 0 ? r.ex[at] : { ...e.target }, cfg => update(s => {
      const x = s.active.entries[cur], rx = s.routines.find(y => y.id === A.routineId)?.ex
      if (at >= 0) rx[at] = { id: e.id, sg: rx[at].sg, ...cfg }
      if (modeOf({ ...cfg, id: e.id }) !== modeFor(x)) return
      x.target = { ...cfg }
      if (cfg.weight > 0) x.sets.forEach(y => { if (!y.done && !y.w) y.w = cfg.weight })
    }), null, r)
  }
  const go = d => update(s => { s.active.cur = Math.min(A.entries.length - 1, Math.max(0, cur + d)) })
  const menu = () => sheet(close => <MenuSheet e={e} idx={cur} start={A.start} name={A.name} close={close} act={{ swap: () => swapEntry(cur), settings, add: addExercise, discard }} />, t('More'))
  const list = () => sheet(close => <ListSheet onAdd={addExercise} close={close} />, A.name)

  const top = <div className="wk-top">
    {/* leaving is not discarding: the workout keeps running and a pill brings you back */}
    <button aria-label={t('Back')} onClick={() => foldNav('/home')}><Icon name="chevronDown" /></button>
    <button aria-label={t('More')} onClick={menu}><Icon name="more" /></button>
  </div>
  if (!e) return <div className={'wk k-' + kind}><div className="wk-none">{top}
    <Buddy kind={kind} size={240} /><h1>{t('Pick your first exercise')}</h1><Button variant="primary" icon="plus" onClick={addExercise}>{t('Add an exercise')}</Button></div></div>

  const ex = exOr(e.id), last = lastEntryFor(S, e.id), plan = reason(e), mac = machineOf(S, ex)
  const left = A.entries.findIndex((x, k) => k !== cur && !exDone(x))
  const names = stepNames(e), upNext = openStep(e), next = upNext && names.find(x => x.i === upNext.i && x.j === upNext.j)
  return <div className={'wk k-' + kind}>
    <i className="edge" />
    <div className="wk-stage">
      <Media ex={ex} key={e.id} stage kind={kind} />
      {top}
      {mac ? <button className="wk-mac" onClick={() => machineSheet(ex)}><span>{t('Machine')}</span><b className="d">{mac}</b></button>
        : mac === '' && <button className="wk-mac add" aria-label={t('Machine number')} onClick={() => machineSheet(ex)}><Icon name="plus" />{t('Machine')}</button>}
    </div>
    <div className="wk-head">
      <div className="row" style={{ gap: 8 }}>
        <h1 key={cur} className="exn">{cap(ex.n)}</h1>
        {!timer && !work && A.entries.length > 1 && <>
          <button className="iconbtn" aria-label={t('Previous exercise')} disabled={!cur} onClick={() => go(-1)}><Icon name="chevronLeft" /></button>
          <button className="pos d" aria-label={t('All exercises in this workout')} onClick={list}>{cur + 1}/{A.entries.length}</button>
          <button className="iconbtn" aria-label={t('Next exercise')} disabled={cur === A.entries.length - 1} onClick={() => go(1)}><Icon name="chevronRight" /></button></>}
      </div>
      <div className="wk-sub">
        {unit.length > 1 && <span className="tag nocap"><Icon name="link" />{t('Superset')}</span>}
        <PgBadge id={e.id} button />
        {(last || plan) && <button className="lasttime" onClick={() => sheet(close => <LastSheet e={e} last={last} onSwap={() => swapEntry(cur)} close={close} />, t('Last time'))}>
          {(plan || harder(S, e)) && <Icon name={plan?.kind === 'deload' ? 'arrowDown' : plan?.kind === 'up' || !plan ? 'arrowUp' : 'lightbulb'} />}
          <span>{last ? t('Last time {0}', lastLine(e.id, last, S.unit)) : t('Why these numbers')}</span></button>}
      </div>
      <GentleTip />
    </div>
    {work ? <WorkPanel work={work} /> : timer ? <RestPanel timer={timer} kind={kind} start={A.start} asks={asks} e={e} names={names} next={next} />
      : <SetPanel key={cur} e={e} idx={cur} kind={kind} step={step} setSel={setSel} onField={onField} onTick={(st, on, el) => onTick(cur, st, on, el)} onTimed={i => startTimed(cur, i)}
        next={left >= 0 ? { label: t('Next exercise'), go: () => update(s2 => { s2.active.cur = left }) } : { label: t('Finish workout'), go: () => finishWorkout() }} />}
  </div>
}

export default function Workout() {
  const active = useStore(s => s.S.active)
  // the finish screen sits over this view; don't flash the start chooser behind it
  const finishing = useUI(s => s.sheets.some(x => x.finish))
  return active ? <ActiveWorkout /> : finishing ? null : <StartChooser />
}
