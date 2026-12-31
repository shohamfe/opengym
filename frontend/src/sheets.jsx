import { useEffect, useRef, useState } from 'react'
import { useStore } from './store/useStore.js'
import { useUI, armStale, cancelStale } from './store/useUI.js'
import { EXIDX, BODYPARTS, isCardio, isBodyweightEq, isUnilateralEx, allExercises, searchExercises, machineNo, equipmentOf } from './lib/exercises.js'
import { fmtDate, fmtNum, todayISO, uid, exCount, DAYN, DAYS } from './lib/format.js'
import { lastEntryFor, bestWeightFor, buildSets, effectiveRoutineId, workoutVolume, setsDone, lastBW, setLabel, defaultConfig, cleanupSg, modeOf, effortOf, isBw, isPerSide, sideReps, swapConfig } from './lib/history.js'
import { isWork, cleanSet } from './lib/tech.js'
import { beep } from './lib/sound.js'
import { t, instrFor, getLang, INSTR_LANGS } from './lib/i18n.js'
import { nav, foldNav } from './lib/nav.js'
import { starterRoutines, pregnancyStarterRoutines } from './lib/starter.js'
import { pregOf, labelOf, reasonOf, gentle } from './lib/pregnancy.js'
import { PgBadge, pregnancySheet } from './components/Pregnancy.jsx'
import Media, { Thumb, MachineNo } from './components/Media.jsx'
import Stepper from './components/Stepper.jsx'
import Icon from './components/Icon.jsx'
import Buddy from './components/Buddy.jsx'
import Month from './components/Month.jsx'
import Effort, { asksEffort } from './components/Effort.jsx'
import { KINDS, KIND_NAME, kindOf, kindOfWorkout, muscleColor } from './lib/kind.js'
import { celebrate } from './lib/celebrate.js'
import { Button, NumberField, SearchField, Slider, Switch, Segmented, SelectRow, Row, Section } from './components/ui.jsx'
import BodyMap from './components/BodyMap.jsx'
import { loadOfWorkouts } from './lib/muscles.js'
import { bodyOf } from './lib/profile.js'
import { parseImport, mergeImport } from './lib/import-csv.js'
import { buildPlanBundle, parsePlan, mergePlan, printPlan } from './lib/plan-share.js'
import { estimate1RM, best1RM, is1RMRecord, REP_CAP } from './lib/onerm.js'
import { nextPrescription, applyPrescription, policyFor, defaultIncrement, POLICIES_FOR, POLICY_NAME } from './lib/progression.js'
import { MOBILE, shareExport } from './lib/mobile.js'

const S = () => useStore.getState().S
const update = (...a) => useStore.getState().update(...a)
const ui = () => useUI.getState()
const toast = m => ui().toast(m)
const snd = () => S().sound

/* ============================ custom confirm dialog ============================ */
function ConfirmDialog({ title, message, confirmText, cancelText, danger, onConfirm, close }) {
  return <div style={{ textAlign: 'center' }}>
    {title && <h3 style={{ marginBottom: 8 }}>{title}</h3>}
    <div className="muted" style={{ margin: '0 8px 20px', lineHeight: 1.45 }}>{message}</div>
    <button className={'btn ' + (danger ? 'danger' : 'primary')} onClick={() => { close(); onConfirm && onConfirm() }}>{confirmText || t('Confirm')}</button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" className="dim" onClick={close}>{cancelText || t('Cancel')}</Button>
  </div>
}
// Themed replacement for window.confirm — callback-based (no blocking).
export function confirmSheet(opts) {
  ui().openSheet(close => <ConfirmDialog {...opts} close={close} />, { kind: 'center' })
}

/* ============================ starter plan ============================ */
export function loadStarterPlan() {
  const [push, pull, legs] = starterRoutines()
  update(st => {
    st.routines.push(push, pull, legs)
    st.week[1] = push.id; st.week[3] = pull.id; st.week[5] = legs.id
  })
  toast(t('Starter plan loaded — Mon Push · Wed Pull · Fri Legs'))
}
export function loadPregnancyStarter() {
  const [a, b] = pregnancyStarterRoutines()
  update(st => {
    st.routines.push(a, b)
    st.week[1] = a.id; st.week[4] = b.id
  })
  toast(t('Pregnancy starter loaded — Mon A · Thu B'))
}

/* ============================ weight picker (shared: body weight + goal) ============================ */
// Fixed range, not a moving window — a window that resizes itself mid-drag (the previous
// attempt) makes the thumb's position unpredictable: every time it grows, everything already
// placed on it shifts toward one side. A static range never has that problem, at the cost of
// coarser precision per pixel — the +/- buttons cover exact values.
// The ceiling follows the profile's unit: 300 covers a body weight or a working weight in
// kg, but as pounds it cut off at 136 kg — below plenty of people's body weight, and well
// below an everyday squat.
const W_LO = 1
const wHi = unit => (unit === 'lb' ? 660 : 300)
export function WeightInput({ value, setValue, unit }) {
  const W_HI = wHi(unit)
  const clamp = x => Math.max(W_LO, Math.min(W_HI, Math.round((x || 0) * 10) / 10))
  const sv = Math.max(W_LO, Math.min(W_HI, value))
  const onSlide = v => setValue(clamp(v))
  return <>
    <div className="bwstep">
      <button className="bw-pm" onClick={() => onSlide(value - 0.1)} aria-label="minus 0.1"><Icon name="minus" /></button>
      {/* tap the number to type it: stepping from a stale value to 78.4 took a dozen taps */}
      <div className="bw-read"><NumberField className="bw-num" aria-label={t('Weight ({0})', unit)} value={value} onChange={v => setValue(v == null ? v : Math.min(W_HI, v))} /><span className="u"> {unit}</span></div>
      <button className="bw-pm" onClick={() => onSlide(value + 0.1)} aria-label="plus 0.1"><Icon name="plus" /></button>
    </div>
    <div className="chips" style={{ justifyContent: 'center', marginBlock: 8 }}>
      <button className="chip" onClick={() => onSlide(value - 1)}>−1</button>
      <button className="chip" onClick={() => onSlide(value - 0.5)}>−0.5</button>
      <button className="chip" onClick={() => onSlide(value + 0.5)}>+0.5</button>
      <button className="chip" onClick={() => onSlide(value + 1)}>+1</button>
    </div>
    <Slider value={sv} min={W_LO} max={W_HI} step={0.5} onChange={onSlide} />
  </>
}

/* ============================ body weight ============================ */
function BwSheet({ required, onDone, close }) {
  const st = useStore(s => s.S)
  const unit = st.unit
  const bw = lastBW(st)
  const [v, setV] = useState(bw ? bw.w : 70)
  const save = () => {
    const n = Math.round((v || 0) * 10) / 10
    if (!n || n <= 0) { toast(t('Enter a valid weight')); return }
    update(s => {
      const iso = todayISO()
      const ex = s.bodyweight.find(b => b.d === iso)
      if (ex) { ex.w = n; ex.t = Date.now() } else s.bodyweight.push({ d: iso, w: n, t: Date.now() })
      s.bodyweight.sort((a, b) => (a.d < b.d ? -1 : 1))
    })
    close()
    if (onDone) onDone(n); else toast(t('Weight saved'))
  }
  const recent = [...st.bodyweight].reverse().slice(0, 3)
  // first tap arms, second deletes: the trash sits right under a thumb scrolling the list
  const [armed, setArmed] = useState(null)
  useEffect(() => { if (!armed) return; const tm = setTimeout(() => setArmed(null), 3000); return () => clearTimeout(tm) }, [armed])
  const delEntry = d => armed === d ? (update(s => { s.bodyweight = s.bodyweight.filter(b => b.d !== d) }), setArmed(null)) : setArmed(d)
  return <>
    <h3>{required ? t('Your weight today') : t('Log body weight')}</h3>
    <WeightInput value={v} setValue={setV} unit={unit} />
    <div style={{ height: 14 }} />
    <Button variant="primary" onClick={save}>{required ? t('Save & start workout') : t('Save')}</Button>
    {required && <>
      <Button variant="ghost" onClick={() => { close(); onDone && onDone(null) }}>{t('Skip today')}</Button>
      <Button variant="ghost" className="dim" onClick={() => { close(); nav('/workout') }}>{t('Choose a different workout')}</Button>
    </>}
    {!required && recent.length > 0 && <>
      <h4 className="sec">{t('Recent weigh-ins')}</h4>
      <div className="sect-b">
        {recent.map(b => <Row key={b.d} title={fmtDate(b.d, true)}>
          <span className="d" style={{ fontSize: 20 }}>{fmtNum(b.w)} {unit}</span>
          {armed === b.d
            ? <button className="btn danger sm" onClick={() => delEntry(b.d)}>{t('Delete')}</button>
            : <button className="iconbtn" style={{ width: 44, height: 44 }} onClick={() => delEntry(b.d)} aria-label={t('Delete')}><Icon name="trash" /></button>}
        </Row>)}
      </div>
    </>}
  </>
}
export function bwSheet(opts = {}) {
  // swiping the pre-workout check-in away is the same as "Choose a different workout"
  const h = ui().openSheet(close => <BwSheet {...opts} close={close} />, { onDismiss: opts.required ? () => nav('/workout') : undefined })
  return h
}

/* ============================ import from another app ============================ */
// Shows what a parsed export would actually do before anything is written. An import is
// the one action where "just try it" is expensive — it's someone's entire training
// history — so the numbers, the unit conversion and the exercises we couldn't recognise
// are all on screen before the confirm button.
function ImportSummary({ parsed, close }) {
  const st = useStore(s => s.S)
  const isBW = parsed.kind === 'bodyweight'
  const have = isBW
    ? parsed.bodyweight.filter(b => st.bodyweight.some(x => x.d === b.d)).length
    : parsed.workouts.filter(w => st.workouts.some(x => x.d === w.d)).length
  const fresh = (isBW ? parsed.bodyweight.length : parsed.workouts.length) - have

  const doImport = () => {
    let res
    update(s => { res = mergeImport(s, parsed) })
    close()
    toast(isBW
      ? t('{0} weigh-ins imported', res.added)
      : t('{0} workouts imported', res.added))
  }

  return <>
    <h3>{parsed.source ? t('Import from {0}', parsed.source) : t('Import history')}</h3>
    <div className="muted small" style={{ marginBottom: 12 }}>
      {parsed.from === parsed.to ? fmtDate(parsed.from, true) : fmtDate(parsed.from, true) + ' – ' + fmtDate(parsed.to, true)}
    </div>

    <div className="tiles" style={{ textAlign: 'left' }}>
      {isBW ? <>
        <div className="tile"><div className="l">{t('Weigh-ins')}</div><div className="v">{parsed.bodyweight.length}</div></div>
        <div className="tile"><div className="l">{t('New')}</div><div className="v">{fresh}</div></div>
      </> : <>
        <div className="tile"><div className="l">{t('Workouts')}</div><div className="v">{parsed.workouts.length}</div></div>
        <div className="tile"><div className="l">{t('Sets')}</div><div className="v">{parsed.sets}</div></div>
        <div className="tile"><div className="l">{t('Exercises matched')}</div><div className="v">{parsed.matched}</div></div>
        <div className="tile"><div className="l">{t('Added as your own')}</div><div className="v">{parsed.created}</div></div>
      </>}
    </div>

    {parsed.mixedUnits ? <div className="small" style={{ color: 'var(--yellow-t)', marginBottom: 10 }}>
      {t('The file mixes kg and lb — each set is converted to {0}.', st.unit)}
    </div> : parsed.converted ? <div className="small" style={{ color: 'var(--yellow-t)', marginBottom: 10 }}>
      {t('The file is in {0} and your profile is in {1} — weights will be converted.', parsed.fileUnit, st.unit)}
    </div> : null}
    {!isBW && !parsed.fileUnit && !parsed.mixedUnits && <div className="small dim" style={{ marginBottom: 10 }}>
      {t('The file does not say which unit it uses — numbers are imported as they are.')}
    </div>}
    {have > 0 && <div className="small dim" style={{ marginBottom: 10 }}>
      {t('{0} days already have data here and will be left alone.', have)}
    </div>}
    {/* The file rated its sets. Say so: the column is off by default, so the ratings would
        otherwise arrive invisibly and look like they had been dropped. */}
    {!isBW && (parsed.rirSets + parsed.rpeSets) > 0 && <div className="small dim" style={{ marginBottom: 10 }}>
      {t(effortOf(st) === 'none'
        ? '{0} sets bring an {1} with them — switch on Effort per set in Settings to see it.'
        : '{0} sets bring an {1} with them.',
      parsed.rirSets || parsed.rpeSets, parsed.rirSets ? 'RIR' : 'RPE')}
    </div>}
    {!isBW && parsed.unmatchedNames.length > 0 && <>
      <h4 className="sec">{t('Not in the library — added as your own exercises')}</h4>
      <div className="mchips" style={{ marginBottom: 12 }}>
        {parsed.unmatchedNames.slice(0, 12).map(n => <span key={n} className="mchip capitalize">{n}</span>)}
        {parsed.unmatchedNames.length > 12 && <span className="mchip">+{parsed.unmatchedNames.length - 12}</span>}
      </div>
    </>}

    <Button variant="primary" onClick={doImport} disabled={!fresh}>
      {fresh ? t('Import') : t('Nothing new to import')}
    </Button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" className="dim" onClick={close}>{t('Cancel')}</Button>
  </>
}

/** Read a CSV/XML export, then show what it would do. */
export function importFromApp(file, onDone) {
  const rd = new FileReader()
  rd.onload = () => {
    let parsed
    try { parsed = parseImport(String(rd.result), { unit: S().unit }) }
    catch (e) { toast(t('Could not read that file')); return }
    if (parsed.error === 'empty') { toast(t('That file is empty')); return }
    if (parsed.error) { toast(t("That file's columns aren't recognised — see the docs for supported apps.")); return }
    if (parsed.kind === 'bodyweight' ? !parsed.bodyweight.length : !parsed.workouts.length) {
      toast(t('Nothing to import from that file')); return
    }
    ui().openSheet(close => <ImportSummary parsed={parsed} close={close} />)
    onDone && onDone()
  }
  rd.onerror = () => toast(t('Could not read that file'))
  rd.readAsText(file)
}

/* ============================ target weight ============================ */
export function bwDeltaColor(delta, currentW) {
  if (!delta) return 'var(--label-2)'
  if (!S().targetW) return 'var(--label)'
  const up = S().targetW > currentW
  return (delta > 0) === up ? 'var(--green-t)' : 'var(--red-t)'
}
function GoalSheet({ close }) {
  const st = S()
  const bw = lastBW(st)
  const [v, setV] = useState(st.targetW || (bw ? bw.w : 70))
  return <>
    <h3>{t('Target weight')}</h3>
    <WeightInput value={v} setValue={setV} unit={st.unit} />
    <div style={{ height: 14 }} />
    <Button variant="primary" onClick={() => {
      const n = Math.round((v || 0) * 10) / 10
      if (!n || n <= 0) { toast(t('Enter a valid weight')); return }
      update(s => { s.targetW = n }); close()
      const b = lastBW(S()); toast(t('Goal set: {0}', fmtNum(n) + ' ' + st.unit) + (b ? ' (' + t('{0} to go', fmtNum(Math.abs(n - b.w))) + ')' : ''))
    }}>{t('Save goal')}</Button>
    {st.targetW && <><div style={{ height: 8 }} /><Button variant="danger" onClick={() => { update(s => { s.targetW = null }); close(); toast(t('Goal removed')) }}>{t('Remove goal')}</Button></>}
  </>
}
export const goalSheet = () => ui().openSheet(close => <GoalSheet close={close} />)

/* ============================ exercise detail ============================ */
// Estimated 1RM for one exercise (issue #18): what the log already implies, plus a calculator
// for a set you have not done — so the number is reachable before there is any history.
function OneRM({ ex }) {
  const st = useStore(s => s.S)
  const best = best1RM(st, ex.id)
  const [w, setW] = useState(best ? best.w : (st.exWeights[ex.id] || {}).w || 20)
  const [r, setR] = useState(best ? best.r : 5)
  const est = estimate1RM(w, r)
  return <>
    <h4 className="sec">{t('Estimated 1RM')}</h4>
    {best && <div className="small" style={{ marginBottom: 8 }}>
      {t('From your log:')} <b>{fmtNum(best.est)} {st.unit}</b>
      <span className="dim">, {t('{0} × {1} on {2}', fmtNum(best.w) + ' ' + st.unit, best.r, fmtDate(best.d, true))}</span>
    </div>}
    <div className="row cfgrow" style={{ marginBottom: 10 }}>
      <Stepper label={t('Weight ({0})', st.unit)} value={w} step={2.5} onChange={setW} />
      <Stepper label={t('Reps')} value={r} step={1} decimal={false} onChange={setR} />
    </div>
    <div className="row between" style={{ marginBottom: 4 }}>
      <span className="muted small">{t('Estimate')}</span>
      <b className="accent" style={{ fontSize: 20 }}>{est === null ? '—' : fmtNum(est) + ' ' + st.unit}</b>
    </div>
    <div className="small dim">{est === null
      ? t('Enter a weight and 1–{0} reps — beyond that an estimate is guesswork.', REP_CAP)
      : t('Epley formula — a calculation from one set, not a tested max.')}</div>
  </>
}

function ExerciseDetail({ ex, close }) {
  const st = useStore(s => s.S)
  const last = lastEntryFor(st, ex.id)
  const preg = !!pregOf(st)
  const best = preg ? 0 : bestWeightFor(st, ex.id)
  const est = preg || isCardio(ex) ? null : best1RM(st, ex.id)
  const times = st.workouts.filter(w => w.entries.some(e => e.id === ex.id)).length
  const nums = [best > 0 && [fmtNum(best), t('best, {0}', st.unit)], est && [fmtNum(est.est), t('one-rep max')], times > 0 && [times, t(times === 1 ? 'workout' : 'workouts')]].filter(Boolean)
  return <div className={'k-' + kindOf({ ex: [{ id: ex.id, sets: 1 }] })}>
    <h3 className="exn">{ex.n}</h3>
    <Media ex={ex} />
    <div className="row" style={{ gap: 6, flexWrap: 'wrap', margin: '0 4px 12px' }}>
      <PgBadge id={ex.id} button />
      {[...new Set([ex.tg || ex.bp, ex.eq, ...(ex.sm || []).slice(0, 3)])].filter(Boolean).map(x => <span key={x} className="tag">{t(x)}</span>)}
    </div>
    {nums.length > 0 && <div className="nums">{nums.map(([v, l]) => <div key={l}><p className="d">{v}</p><p>{l}</p></div>)}</div>}
    <div className="sect-b" style={{ marginBlock: 8 }}>
      <Row icon="dumbbell" title={t('Machine number')}>
        <input maxLength={8} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} className="hfield" placeholder="–" aria-label={t('Machine number')} value={st.machines?.[ex.id] ?? ''}
          onChange={e => { const v = machineNo(e.target.value); update(s => { s.machines ||= {}; if (v) s.machines[ex.id] = v; else delete s.machines[ex.id] }) }} style={{ width: 92 }} />
      </Row>
      {last && <Row icon="history" title={t('Last time')} subtitle={fmtDate(last.d, true) + ': ' + last.sets.map(s => setLabel(ex.id, s, last.target)).join(', ')} />}
    </div>
    {labelOf(ex.id, st) && <>
      <div className={'exnote pgnote ' + { avoid: 'avoid', caution: 'care', rec: 'good' }[labelOf(ex.id, st)]}>{t(reasonOf(ex.id, st))}</div>
      <Button size="sm" variant="ghost" trailingIcon="chevronRight" style={{ marginBottom: 8 }} onClick={() => pregnancySheet()}>{t('About exercise in pregnancy')}</Button>
    </>}
    {ex.desc && <div className="exnote">{ex.desc}</div>}
    {instrFor(ex).length > 0 && <><h4 className="sec">{t('How to do it')}</h4>{!INSTR_LANGS.includes(getLang()) && <p className="small muted" style={{ margin: '-6px 8px 12px' }}>{t('instructions in English')}</p>}<ol className="steps-list">{instrFor(ex).map((s, i) => <li key={i}>{s}</li>)}</ol></>}
    {/* pregnancy: no max-strength estimates (coach: no maximal efforts) */}
    {!isCardio(ex) && !preg && <OneRM ex={ex} />}
    {ex.custom && <div className="row" style={{ gap: 8, marginTop: 16 }}>
      <Button icon="pencil" style={{ flex: 1 }} onClick={() => { close(); customExSheet(ex) }}>{t('Edit')}</Button>
      <Button icon="trash" className="ghost red" style={{ flex: 1 }} onClick={() => deleteCustomEx(ex, close)}>{t('Delete')}</Button>
    </div>}
    <div className="sheet-foot"><Button variant="primary" onClick={() => addToRoutineSheet(ex)}>{t('Add to a workout')}</Button></div>
  </div>
}
export const exerciseDetailSheet = ex => ui().openSheet(close => <ExerciseDetail ex={ex} close={close} />)

/* ============================ add to routine ============================ */
function AddToRoutine({ ex, close }) {
  const st = useStore(s => s.S)
  const pick = rid => {
    close()
    const isNew = rid === '_new'
    exConfigSheet(ex, null, cfg => {
      update(s => {
        let r = isNew ? { id: uid(), name: t('New routine'), ex: [] } : s.routines.find(x => x.id === rid)
        if (isNew) s.routines.push(r)
        if (r) r.ex.push({ id: ex.id, ...cfg })
      })
      const r = isNew ? S().routines[S().routines.length - 1] : st.routines.find(x => x.id === rid)
      toast(t('“{0}” added to {1}', ex.n, r ? r.name : t('routine')))
      if (isNew && r) nav('/plan/r/' + r.id)
    }, null, isNew ? null : st.routines.find(x => x.id === rid))
  }
  return <>
    <h3>{t('Add to a workout')}</h3>
    <div className="sect-b">
      {st.routines.map(r => <button key={r.id} className="lrow tap exrow" onClick={() => pick(r.id)}>
        <KindDot kind={kindOf(r)} /><span className="lrow-m"><span className="lrow-t">{r.name}</span></span>
        <span className="muted">{r.ex.some(e => e.id === ex.id) ? t('already in') : exCount(r.ex.length)}</span></button>)}
      <Row icon="plus" title={t('New workout')} onClick={() => pick('_new')} />
    </div>
  </>
}
export const addToRoutineSheet = ex => avoidGuard(ex, () => ui().openSheet(close => <AddToRoutine ex={ex} close={close} />))

// Adding an exercise usually avoided at this stage asks once; Take care adds silently (pm-spec 5).
export function avoidGuard(ex, go) {
  if (labelOf(ex.id, S()) !== 'avoid') return go()
  confirmSheet({ title: t('Usually avoided in pregnancy'), message: t(reasonOf(ex.id, S())), confirmText: t('Add anyway'), onConfirm: go })
}

/* ============================ custom exercises (issue #11) ============================ */
// Name + body part is all it takes — the exercise then behaves like any built-in one
// (planning, logging, PRs, stats), just without an animation.
function CustomExForm({ existing, prefill, onDone, close }) {
  const [n, setN] = useState(existing ? existing.n : (prefill || ''))
  const [bp, setBp] = useState(existing ? existing.bp : '')
  const [desc, setDesc] = useState(existing ? (existing.desc || '') : '')
  const save = () => {
    const name = n.trim()
    if (!name) { toast(t('Give it a name')); return }
    if (!bp) { toast(t('Pick a body part')); return }
    const dup = allExercises(S()).find(e => e.n.toLowerCase() === name.toLowerCase() && e.id !== (existing || {}).id)
    if (dup) { toast(t('“{0}” already exists', dup.n)); return }
    const d = desc.trim().slice(0, 1000)
    let id = existing && existing.id
    if (existing) update(s => { const c = (s.customEx || []).find(x => x.id === id); if (c) { c.n = name; c.bp = bp; c.desc = d } })
    else {
      id = 'c' + uid()
      update(s => { (s.customEx = s.customEx || []).push({ id, n: name, bp, desc: d, tg: '', eq: 'custom', custom: true }) })
    }
    close()
    toast(existing ? t('Saved') : t('“{0}” created', name))
    onDone && onDone(EXIDX[id])
  }
  return <>
    <h3>{existing ? t('Edit custom exercise') : t('Create your own exercise')}</h3>
    <input className="input" placeholder={t('Exercise name')} value={n} onChange={e => setN(e.target.value)} />
    <div className="wrapchips">
      {BODYPARTS.map(b => <button key={b} className={'chip' + (bp === b ? ' on' : '')} aria-pressed={bp === b} onClick={() => setBp(b)}>{t(b)}</button>)}
    </div>
    <textarea className="input" rows={4} maxLength={1000} placeholder={t('Notes (optional)')}
      value={desc} onChange={e => setDesc(e.target.value)} />
    <div style={{ height: 14 }} />
    <Button variant="primary" onClick={save}>{existing ? t('Save') : t('Create exercise')}</Button>
    {existing && <><div style={{ height: 8 }} /><Button className="ghost red" icon="trash" onClick={() => { close(); deleteCustomEx(existing) }}>{t('Delete exercise')}</Button></>}
  </>
}
export const customExSheet = (existing, onDone, prefill) => ui().openSheet(close => <CustomExForm existing={existing} prefill={prefill} onDone={onDone} close={close} />)

export function deleteCustomEx(ex, afterDelete) {
  if (S().active?.entries.some(e => e.id === ex.id)) { toast(t('Finish your current workout first')); return }
  confirmSheet({
    title: t('Delete “{0}”?', ex.n),
    message: t('It will be removed from your routines. Already-logged workouts keep their sets.'),
    confirmText: t('Delete'), danger: true,
    onConfirm: () => {
      update(s => {
        s.customEx = (s.customEx || []).filter(x => x.id !== ex.id)
        s.routines.forEach(r => { r.ex = r.ex.filter(e => e.id !== ex.id); cleanupSg(r.ex) })
        // stamp the name into history entries so past workouts stay readable
        s.workouts.forEach(w => w.entries.forEach(e => { if (e.id === ex.id) e.n = ex.n }))
        delete s.exWeights[ex.id]
        if (s.machines) delete s.machines[ex.id]
      })
      toast(t('Exercise deleted'))
      afterDelete && afterDelete()
    }
  })
}

/* ============================ exercise picker ============================ */
// Exercises already used in your routines or past workouts (for the "Chosen" filter + a marker).
function usageMap(st) {
  const u = {}
  st.routines.forEach(r => r.ex.forEach(e => { u[e.id] = (u[e.id] || 0) + 1 }))
  st.workouts.forEach(w => w.entries.forEach(e => { u[e.id] = (u[e.id] || 0) + 1 }))
  return u
}
function ExercisePicker({ onPick: pick, like, good, query }) {
  const st = useStore(s => s.S)
  const usage = usageMap(st)
  // Pregnancy filter: Hide avoid by default, Good picks in Gentle mode or a start-sheet swap.
  const preg = !!pregOf(st)
  const [pg, setPg] = useState(good || gentle(st) ? 'good' : 'safe')
  const onPick = e => avoidGuard(e, () => pick(e))
  const pgOk = e => !preg || pg === 'all' || (pg === 'good' ? labelOf(e.id, st) === 'rec' : labelOf(e.id, st) !== 'avoid')
  const all = allExercises(st)
  const [q, setQ] = useState(query || '')
  const [bp, setBp] = useState('')          // '' = all, '★' = chosen, else a body part
  const [eq, setEq] = useState('')          // '' = any equipment
  // Swapping: '' = all, 'tg' = same target muscle, 'bp' = same body part as `like`.
  const [sim, setSim] = useState(() => !like ? '' : like.tg && all.filter(e => e.id !== like.id && e.tg === like.tg).length >= 2 ? 'tg' : like.bp ? 'bp' : '')
  const [shown, setShown] = useState(50)
  const chosen = !sim && bp === '★'
  const pre = searchExercises(all.filter(e => e.id !== like?.id &&
    (sim ? e[sim] === like[sim] : chosen ? usage[e.id] : (!bp || e.bp === bp))), q, st.machines)
  let base = pre.filter(pgOk)
  const hidden = preg && pg === 'safe' ? pre.length - base.length : 0
  if (chosen) base = [...base].sort((a, b) => (usage[b.id] - usage[a.id]) || (a.n < b.n ? -1 : 1))
  const eqOpts = equipmentOf(base)
  // Drop the equipment filter if the search narrowed it away, so you never hit a dead end.
  const eqOn = eqOpts.includes(eq) ? eq : ''
  const f = eqOn ? base.filter(e => e.eq === eqOn) : base
  const chosenCount = Object.keys(usage).length
  return <>
    <h3>{like ? t('Swap exercise') : t('Add an exercise')}</h3>
    <SearchField placeholder={t('Name or machine number')} aria-label={t('Search')} value={q} onChange={e => { setQ(e.target.value); setShown(50) }} onClear={() => { setQ(''); setShown(50) }} />
    {preg && <Segmented className="pgseg" value={pg} onChange={v => { setPg(v); setShown(50) }}
      options={[{ value: 'all', label: t('All') }, { value: 'safe', label: t('Hide avoid') }, { value: 'good', label: t('Good picks') }]} />}
    {like &&<div className="chips" style={{ marginTop: 10, marginBottom: 6 }}>
      {[like.tg && ['tg', t('Same muscle ({0})', t(like.tg))], like.bp && ['bp', t('Same body part ({0})', t(like.bp))], ['', t('All')]].filter(Boolean).map(([k, label]) =>
        <button key={k} className={'chip nocap' + (sim === k ? ' on' : '')} onClick={() => { setSim(k); setEq(''); setShown(50) }}>{label}</button>)}
    </div>}
    {!sim && <div className="chips" style={{ marginTop: like ? 0 : 10, marginBottom: eqOpts.length > 1 ? 6 : 10 }}>
      {chosenCount > 0 && <button className={'chip' + (bp === '★' ? ' on' : '')} onClick={() => { setBp('★'); setEq(''); setShown(50) }}>{t('Yours')}</button>}
      <button className={'chip nocap' + (!bp ? ' on' : '')} onClick={() => { setBp(''); setEq(''); setShown(50) }}>{t('All')}</button>
      {BODYPARTS.map(b => <button key={b} className={'chip' + (bp === b ? ' on' : '')} onClick={() => { setBp(b); setEq(''); setShown(50) }}>{t(b)}</button>)}
    </div>}
    {eqOpts.length > 1 && <div className="chips" style={{ marginBottom: 10 }}>
      <button className={'chip nocap' + (!eqOn ? ' on' : '')} onClick={() => { setEq(''); setShown(50) }}>{t('Any equipment')}</button>
      {eqOpts.map(x => <button key={x} className={'chip' + (eqOn === x ? ' on' : '')} onClick={() => { setEq(x); setShown(50) }}>{t(x)}</button>)}
    </div>}
    <div className="sect-b">
      {f.slice(0, shown).map(e => <button key={e.id} className="lrow tap exrow" onClick={() => onPick(e)}>
        <Thumb ex={e} /><span className="lrow-m"><span className="exn">{e.n}</span><span className="lrow-s tags"><PgBadge id={e.id} /><MachineNo id={e.id} /><span className="exn">{t(e.tg || e.bp)}, {t(e.eq)}</span></span></span>
        {usage[e.id] && <Icon name="check" className="lrow-c" aria-label={t('Yours')} />}</button>)}
      {f.length === 0 && <div className="empty">{chosen && !q ? t('Nothing chosen yet — add exercises and they’ll show up here.') : t('No match')}</div>}
      {!like && f.length <= shown && <Row icon="plus" title={t('Create your own')} onClick={() => customExSheet(null, ex => onPick(ex), q.trim())} />}
    </div>
    {hidden > 0 && <div className="dim small" style={{ margin: '8px 2px 0' }}>{t("{0} hidden because they're usually avoided now", hidden)}</div>}
    {f.length > shown && <><div style={{ height: 8 }} /><Button onClick={() => setShown(s => s + 50)}>{t('Show more')}</Button>
      {!like && <Button variant="ghost" icon="plus" onClick={() => customExSheet(null, ex => onPick(ex), q.trim())}>{t('Create your own')}</Button>}</>}
  </>
}
export const exercisePicker = (onPick, opts) => ui().openSheet(() => <ExercisePicker onPick={onPick} like={opts?.like} good={opts?.good} query={opts?.query} />)

/* ============================ exercise config ============================ */
// Progression settings for one exercise (issue #17). Shown inside the config sheet because
// "how does this lift go up" belongs next to sets and reps, not in a separate screen. Left
// on "follow the routine" it inherits, so most people never touch it.
function ProgressionFields({ ex, mode, c, setC, routine, unit }) {
  const options = POLICIES_FOR[mode] || ['off']
  if (options.length < 2) return null
  const inherited = policyFor({ id: ex.id }, routine, mode)
  const active = policyFor({ ...c, id: ex.id }, routine, mode)
  const inc = c.inc > 0 ? c.inc : (mode === 'time' ? 5 : defaultIncrement(ex.id, unit))
  return <>
    <h4 className="sec">{t('Progression')}</h4>
    <div className="sect-b" style={{ marginBottom: 8 }}>
      <SelectRow title={t('Rule')} sheetTitle={t('Progression')} value={c.prog || ''} onChange={v => setC(x => ({ ...x, prog: v || undefined }))}
        options={[{ value: '', label: t('Follow the routine ({0})', t(POLICY_NAME[inherited])) },
          ...options.map(p => ({ value: p, label: t(POLICY_NAME[p]) }))]} />
    </div>
    {active !== 'off' && <div className="row cfgrow" style={{ marginBottom: 18 }}>
      <Stepper label={mode === 'time' ? t('Step (seconds)') : t('Step ({0})', unit)} value={inc}
        step={mode === 'time' ? 5 : 1.25} decimal={mode !== 'time'} onChange={v => setC(x => ({ ...x, inc: v }))} />
      {active === 'double' && <Stepper label={t('Reps from')} value={c.repsMin || Math.max(1, (c.reps || 10) - 2)}
        step={1} decimal={false} onChange={v => setC(x => ({ ...x, repsMin: v }))} />}
    </div>}
  </>
}

function ExConfig({ ex, existing, onSave, onDelete, close, routine, onSwap, extra }) {
  const st = useStore(s => s.S)
  const cardio = isCardio(ex.id)
  const [c, setC] = useState(existing || defaultConfig(ex.id))
  // Cardio keeps its own duration+speed form; the reps/time choice (issue #16) is offered for
  // everything else, which is where the gap was — planks, hangs, wall sits, loaded carries.
  const mode = cardio ? 'cardio' : modeOf({ ...c, id: ex.id })
  // Both default from the dataset and are then whatever the config says — see isBw.
  const bw = !cardio && isBw({ ...c, id: ex.id })
  const perSide = isPerSide(c)
  // Keep whatever the other mode already had (sets, weight) and fill only what is missing.
  const setMode = m => setC(x => ({ ...defaultConfig(ex.id, m), ...x, mode: m }))
  const save = () => {
    close()
    const sets = Math.max(1, Math.round(c.sets) || (cardio ? 1 : 3))
    // Only carry progression settings that differ from the inherited default, so a plan file
    // stays readable and "follow the routine" keeps meaning exactly that.
    const prog = {}
    if (c.prog) prog.prog = c.prog
    if (c.inc > 0) prog.inc = c.inc
    // Written only when it differs from what the dataset already says, so a barbell config
    // stays exactly the shape it was before these flags existed.
    // `bodyweight` is true of a hold as much as of a set of reps; `side` is not — it counts
    // reps, and a timed hold has none. Switching an exercise to Time therefore drops it
    // rather than carrying a flag nothing downstream can read.
    const flags = {}
    if (bw !== isBodyweightEq(ex.id)) flags.bodyweight = bw
    if (cardio) onSave({ sets, min: Math.max(1, Math.round(c.min) || 20), speed: Math.max(0, c.speed || 8) })
    else if (mode === 'time') onSave({ sets, mode: 'time', sec: Math.max(1, Math.round(c.sec) || 45), weight: Math.max(0, c.weight || 0), ...flags, ...prog })
    else {
      // A unilateral target is stored even: the split has to divide, and a typed 15 would
      // otherwise plan seven reps on one side and eight on the other, every session.
      const typed = Math.max(1, Math.round(c.reps) || 10)
      const reps = perSide ? Math.ceil(typed / 2) * 2 : typed
      const out = { sets, mode: 'reps', reps, weight: Math.max(0, c.weight || 0), ...flags, ...(perSide ? { side: true } : isUnilateralEx(ex.id) ? { side: false } : {}), ...prog }
      if (policyFor({ ...c, id: ex.id }, routine, 'reps') === 'double') out.repsMin = Math.min(reps, Math.max(1, Math.round(c.repsMin) || Math.max(1, reps - 2)))
      // A ceiling below the working reps would tell you to add a set on day one.
      if (bw && !(out.weight > 0) && c.repsMax > 0) out.repsMax = Math.max(reps, Math.round(c.repsMax))
      onSave(out)
    }
  }
  return <>
    <h3 className="exn">{ex.n}</h3>
    <div className={'tint k-' + kindOf({ ex: [{ id: ex.id, sets: 1 }] })}>
      {(cardio ? [['sets', t('Intervals'), 1], ['min', t('Minutes'), 1], ['speed', t('km/h'), 0.5]]
        : [['sets', t('Sets'), 1], mode === 'time' ? ['sec', t('Seconds'), 5] : ['reps', t('Reps'), perSide ? 2 : 1],
          // On bodyweight work the number is the belt (issue #32)
          (!bw || c.weight > 0) && ['weight', bw ? t('Added ({0})', st.unit) : st.unit, 2.5]].filter(Boolean)).map(([k, label, step]) => {
        const v = c[k] || 0, set = n => setC(x => ({ ...x, [k]: Math.max(0, Math.round(n * 100) / 100) }))
        return <div key={k} className="tnum"><NumberField className="d" decimal={k === 'weight' || k === 'speed'} value={v} onChange={set} aria-label={label} style={{ '--sz': fmtNum(v).length > 4 ? .72 : 1 }} /><p>{label}</p>
          <div><button aria-label={t('Decrease {0}', label)} onClick={() => set(v - step)}><Icon name="minus" /></button><button aria-label={t('Increase {0}', label)} onClick={() => set(v + step)}><Icon name="plus" /></button></div></div>
      })}
    </div>
    {!cardio && <Segmented value={mode} onChange={setMode} options={[{ value: 'reps', label: t('Reps') }, { value: 'time', label: t('Time') }]} />}
    {/* ---------- bodyweight + per side (issues #31/#32/#33) ---------- */}
    {!cardio && <div className="sect-b" style={{ marginBlock: 10 }}>
      <Row icon="figureStrength" title={t('Body weight only')}>
        <Switch checked={bw && !(c.weight > 0)} onChange={v => setC(x => ({ ...x, bodyweight: v || isBodyweightEq(ex.id), weight: v ? 0 : x.weight || (isBodyweightEq(ex.id) ? 2.5 : 0) }))} />
      </Row>
      {mode === 'reps' && <Row icon="shuffle" title={t('Left and right separately')} value={perSide ? t('{0} per side', fmtNum(sideReps(c.reps))) : undefined}>
        {/* Turning it on rounds the target up to an even number, since half of an odd
            total is a rep one side does not get. */}
        <Switch checked={perSide} onChange={v => setC(x => ({ ...x, side: v || undefined, reps: v ? Math.ceil((x.reps || 0) / 2) * 2 : x.reps }))} />
      </Row>}
      {/* The rep ceiling only means something when there is no load to add instead. */}
      {mode === 'reps' && bw && !(c.weight > 0) && <Row icon="arrowUp" title={t('Top of the range')}>
        <Stepper value={c.repsMax || 0} step={1} decimal={false} onChange={v => setC(x => ({ ...x, repsMax: v }))} /></Row>}
      <Row icon="info" title={t('How to do it')} accessory="chevron" onClick={() => exerciseDetailSheet(ex)} />
      {extra}
    </div>}
    {ex.desc && <div className="exnote">{ex.desc}</div>}
    <ProgressionFields ex={ex} mode={mode} c={c} setC={setC} routine={routine} unit={st.unit} />
    <div className="sect-b">
      {ex.custom && <Row icon="pencil" title={t('Edit or delete this exercise')} onClick={() => { close(); customExSheet(ex) }} />}
      {onSwap && <Row icon="shuffle" title={t('Swap exercise')} onClick={() => { close(); onSwap() }} />}
      {onDelete && <Row icon="trash" danger title={t('Remove from workout')} onClick={() => { close(); onDelete() }} />}
    </div>
    <div className="sheet-foot"><Button variant="primary" onClick={save}>{existing ? t('Save') : t('Add')}</Button></div>
  </>
}
export const exConfigSheet = (ex, existing, onSave, onDelete, routine, onSwap, extra) => ui().openSheet(close => <ExConfig ex={ex} existing={existing} onSave={onSave} onDelete={onDelete} routine={routine} onSwap={onSwap} extra={extra} close={close} />)

/* ============================ colour and character ============================ */
export const KindDot = ({ kind }) => <span className={'kdot' + (kind ? ' k-' + kind : '')} aria-hidden="true">{kind && <Buddy kind={kind} mood="mini" size={48} />}</span>
export const KindPicker = ({ value, onChange }) => <div className="kinds" role="radiogroup" aria-label={t('Character')}>
  {KINDS.map(k => <button key={k} role="radio" aria-checked={k === value} aria-label={t(KIND_NAME[k])} className={'k-' + k} onClick={() => onChange(k)}><Buddy kind={k} size={100} /></button>)}
</div>

/* ============================ share / print / import a plan ============================ */
export const planToolsSheet = () => ui().openSheet(close => <PlanTools close={close} />)

function PlanTools({ close }) {
  const st = useStore(s => s.S)
  const user = useStore(s => s.user)
  const fileRef = useRef(null)
  const hasRoutines = (st.routines || []).some(r => r.ex && r.ex.length)

  const exportFile = async () => {
    const bundle = buildPlanBundle(st, user?.name ? t('{0}’s plan', user.name) : '')
    const json = JSON.stringify(bundle, null, 2)
    const name = 'opengym-plan-' + todayISO() + '.json'
    if (MOBILE) { try { await shareExport(json, name) } catch (e) { /* dismissed */ } close(); return }
    const blob = new Blob([json], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href)
    close(); toast(t('Plan file saved — send it to a friend'))
  }
  const pickFile = ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) openPlanFile(f, close) }

  return <>
    <h3>{t('Share your plan')}</h3>
    <Button variant="primary" icon="upload" onClick={exportFile} disabled={!hasRoutines}>{t('Export plan file')}</Button>
    {!MOBILE && <>
      <div style={{ height: 8 }} />
      <Button variant="tinted" icon="download" onClick={() => { close(); printPlan(st, user?.name || '') }} disabled={!hasRoutines}>{t('Print / Save as PDF')}</Button>
    </>}
    {!hasRoutines && <div className="dim small" style={{ margin: '12px 2px 0' }}>{t('Add an exercise to a routine first — an empty plan has nothing to share.')}</div>}
    <Button variant="ghost" icon="folder" onClick={() => fileRef.current?.click()}>{t('Import a plan file')}</Button>
    <input ref={fileRef} type="file" accept="application/json,.json" onChange={pickFile} hidden />
  </>
}

// A plan file picked anywhere (Plan tools, onboarding) → the import preview.
export function openPlanFile(f, onParsed) {
  const rd = new FileReader()
  rd.onload = () => {
    try { const bundle = parsePlan(rd.result); onParsed && onParsed(); planImportSheet(bundle) }
    catch (e) { toast(t('Import failed: {0}', e.message)) }
  }
  rd.readAsText(f)
}

export const planImportSheet = bundle => ui().openSheet(close => <PlanImport bundle={bundle} close={close} />)

function PlanImport({ bundle, close }) {
  const [schedule, setSchedule] = useState(false)
  const apply = () => {
    update(s => mergePlan(s, bundle, { schedule }))
    close()
    toast(t('Added {0} routines to your plan', bundle.routineCount))
    nav('/plan')
  }
  return <>
    <h3>{bundle.name ? t('Import “{0}”', bundle.name) : t('Import this plan')}</h3>
    <div className="muted small" style={{ marginBottom: 14 }}>
      {t(bundle.routineCount === 1 ? '{0} routine' : '{0} routines', bundle.routineCount)}
      {' · ' + exCount(bundle.exerciseCount)}
      {bundle.scheduledDays > 0
        ? ' · ' + t(bundle.scheduledDays === 1 ? 'scheduled on {0} day' : 'scheduled on {0} days', bundle.scheduledDays)
        : ''}
    </div>
    <div className="dim small" style={{ marginBottom: 14, lineHeight: 1.4 }}>{t('These are added as new routines — nothing you already have is changed.')}</div>
    {bundle.dropped > 0 && <div className="small" style={{ color: 'var(--yellow-t)', marginBottom: 14, lineHeight: 1.4 }}>
      {t(bundle.dropped === 1
        ? '{0} exercise in the file isn’t in your library and was left out.'
        : '{0} exercises in the file aren’t in your library and were left out.', bundle.dropped)}
    </div>}
    {bundle.scheduledDays > 0 && <div className="sect-b" style={{ marginBottom: 12 }}><Row icon="calendar" title={t('Use this weekly schedule')} subtitle={t('Replaces your current Mon–Sun assignments.')}>
      <Switch checked={schedule} onChange={setSchedule} /></Row></div>}
    <Button variant="primary" onClick={apply}>{t('Add to my plan')}</Button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" className="dim" onClick={close}>{t('Cancel')}</Button>
  </>
}

/* ============================ day override / assign ============================ */
function DayOverride({ iso, close }) {
  const st = useStore(s => s.S)
  const wd = new Date(iso + 'T12:00:00').getDay()
  const weeklyR = st.routines.find(r => r.id === st.week[wd])
  const hasOvr = st.dayPlan[iso] !== undefined
  const effId = effectiveRoutineId(st, iso)
  const isOff = (st.offDays || []).includes(iso)
  const set = v => {
    update(s => {
      s.offDays = (s.offDays || []).filter(d => d !== iso)
      if (v === 'off') s.offDays.push(iso)
      if (!s.offDays.length) delete s.offDays
      // a day off is planned as rest, so the server's day reminder stays quiet too
      if (!v) delete s.dayPlan[iso]; else s.dayPlan[iso] = v === 'off' ? 'rest' : v
    })
    close()
    toast(v === '' ? t('Back to weekly plan') : v === 'off' ? t('{0} is a day off. Your streak is safe.', fmtDate(iso)) : v === 'rest' ? t('{0} set to rest', fmtDate(iso)) : t('{0} planned for {1}', (st.routines.find(r => r.id === v) || {}).name, fmtDate(iso)))
  }
  // a logged day is history: show what was done instead of offering to re-plan it
  const done = st.workouts.filter(w => w.d === iso)
  if (done.length) return <>
    <h3>{fmtDate(iso, 'full')}</h3>
    <div className="sect-b">{done.map(w => <WorkoutRow key={w.id} w={w} onClick={() => { close(); nav('/history/' + w.id) }} />)}</div>
  </>
  return <>
    <h3>{fmtDate(iso, 'full')}</h3>
    <div className="sect-b">
      {st.routines.map(r => <RoutinePick key={r.id} r={r} on={effId === r.id} pick={() => set(r.id)} close={close} />)}
      <Row icon="moon" title={t('Rest day')} accessory={effId === null && !isOff ? 'check' : 'none'} onClick={() => set('rest')} />
      <Row icon="flame" title={t('Day off, streak stays')} accessory={isOff ? 'check' : 'none'} onClick={() => set('off')} />
      {hasOvr && <Row icon="reset" title={t('Back to weekly plan')} value={weeklyR ? weeklyR.name : t('Rest')} onClick={() => set('')} />}
    </div>
  </>
}
// routine row shared by the day pickers: tap picks it, the list button opens it in Plan without picking
function RoutinePick({ r, on, pick, close }) {
  return <div className="row" style={{ gap: 0 }}>
    <button className="lrow tap exrow" onClick={pick} aria-pressed={on}><KindDot kind={kindOf(r)} /><span className="lrow-m"><span className="lrow-t">{r.name}</span></span>
      {on && <Icon name="check" className="lrow-k" />}</button>
    <button className="iconbtn" aria-label={t('View exercises in {0}', r.name)} onClick={() => { close(); nav('/plan/r/' + r.id) }}><Icon name="list" /></button>
  </div>
}
export const dayOverrideSheet = iso => ui().openSheet(close => <DayOverride iso={iso} close={close} />)

function DayAssign({ day, close }) {
  const st = useStore(s => s.S)
  const set = v => { update(s => { if (v) s.week[day] = v; else delete s.week[day] }); close() }
  return <>
    <h3>{t(DAYN[day])}</h3>
    <div className="sect-b">
      {st.routines.map(r => <RoutinePick key={r.id} r={r} on={st.week[day] === r.id} pick={() => set(r.id)} close={close} />)}
      <Row icon="moon" title={t('Rest day')} accessory={st.week[day] ? 'none' : 'check'} onClick={() => set('')} />
    </div>
  </>
}
export const dayAssignSheet = day => ui().openSheet(close => <DayAssign day={day} close={close} />)

/* ============================ calendar ============================ */
function Calendar({ start, close }) {
  const st = useStore(s => s.S)
  const open = (iso, ws) => {
    close()
    if (!ws) dayOverrideSheet(iso)
    else dayWorkoutsSheet(iso, ws)
  }
  return <Month S={st} start={start} onDay={open} plan />
}
export const calendarSheet = start => ui().openSheet(close => <Calendar start={start} close={close} />, { label: t('Calendar') })

// a trained day: its workout, or the choice when there were several
export const dayWorkoutsSheet = (iso, ws) => ws.length === 1 ? nav('/history/' + ws[0].id)
  : ui().openSheet(close => <><h3>{fmtDate(iso, true)}</h3><div className="sect-b">{ws.map(w => <WorkoutRow key={w.id} w={w} onClick={() => { close(); nav('/history/' + w.id) }} />)}</div></>)

/* shared small workout row (used in lists) */
// [value, unit] per stat; value null = unknown/zero, shown as "–" so the columns stay aligned.
export function wStats(w, unit) {
  const ms = w.end - w.start, m = Math.floor(ms / 60000), n = setsDone(w)
  return [ms >= 60000 ? (m >= 60 ? [Math.floor(m / 60) + 'h ' + (m % 60) + 'm', ''] : [m, t('min')]) : [null],
    [n, t(n === 1 ? 'set' : 'sets')], w.vol > 0 ? [fmtNum(Math.round(w.vol)), unit] : [null]]
}
export function WorkoutRow({ w, onClick }) {
  const st = useStore(s => s.S)
  const n = w.prs && !pregOf(st) ? w.prs.length : 0
  const d = new Date(w.d + 'T12:00:00')
  return <button className="lrow tap wrow" onClick={onClick}>
    <span className={'daydot k-' + kindOfWorkout(w, st)}><b className="d">{d.getDate()}</b><span>{t(DAYS[d.getDay()])}</span></span>
    <span className="lrow-m"><span className="lrow-t" dir="auto">{w.name}</span>
      <span className="lrow-s">{wStats(w, st.unit).filter(([v]) => v != null).map(([v, u]) => v + (u && ' ' + u)).join(', ')}{w.light && ', ' + t('Light session')}</span></span>
    {n > 0 && <span className="pr" role="img" aria-label={t('{0} PR', n)}><Icon name="trophy" />{n > 99 ? '99+' : n}</span>}
  </button>
}

/* ============================ workout lifecycle ============================ */
export function startFlow(routineId, checked) {
  const r = routineId && S().routines.find(x => x.id === routineId)
  if (!checked && r && r.ex.some(e => labelOf(e.id, S()) === 'avoid')) {
    ui().openSheet(close => <StartWarning rid={routineId} close={close} />)
    return
  }
  bwSheet({ required: true, onDone: bw => beginWorkout(routineId, bw) })
}

// Once per workout start: list the routine's Avoid exercises, each with a swap to a Good pick
// of the same muscle. A swap edits the routine, so the question does not come back next time.
function StartWarning({ rid, close }) {
  const st = useStore(s => s.S)
  const r = st.routines.find(x => x.id === rid)
  if (!r) return null
  const bad = r.ex.map((e, i) => ({ e, i })).filter(({ e }) => labelOf(e.id, st) === 'avoid')
  const swap = (i, old) => {
    const p = exercisePicker(n => {
      p.close()
      update(s => { const x = s.routines.find(y => y.id === rid).ex; x[i] = { ...swapConfig(x[i], old, n), id: n.id, sg: x[i].sg } })
      toast(t('“{0}” added to {1}', n.n, r.name))
    }, { like: old, good: true })
  }
  return <>
    <h3>{!bad.length ? t('All set.') : bad.length === 1 ? t('1 exercise is usually avoided now') : t('{0} exercises are usually avoided now', bad.length)}</h3>
    {bad.length > 0 && <div className="list" style={{ marginBottom: 12 }}>
      {bad.map(({ e, i }) => { const ex = EXIDX[e.id]; return <div key={i} className="item" style={{ minHeight: 56 }}>
        <Thumb ex={ex} />
        {/* Swap sits under the reason: beside it, the reason was squeezed to ~4 words a line at 320px */}
        <div className="grow"><div className="tt exn">{ex.n}</div><div className="ss">{t(reasonOf(e.id, st))}</div>
          <Button size="sm" variant="tinted" icon="shuffle" style={{ marginTop: 8 }} onClick={() => swap(i, ex)}>{t('Swap')}</Button></div>
      </div> })}
    </div>}
    <div className="sheet-foot">
      <Button variant="primary" onClick={() => { close(); startFlow(rid, true) }}>{bad.length ? t('Start anyway') : t('Start {0}', r.name)}</Button>
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={close}>{t('Cancel')}</Button>
    </div>
  </>
}
export function beginWorkout(routineId, bw) {
  const st = S()
  const r = routineId ? st.routines.find(x => x.id === routineId) : null
  // The prescription is applied as the session is built, so you walk up to the bar with the
  // right weight already on the screen instead of being told about it afterwards. `plan` is
  // kept on the entry purely so the workout can explain the number it chose.
  const entries = (r ? r.ex : []).map(cfg => {
    const plan = nextPrescription(st, cfg, r)
    return { id: cfg.id, sg: cfg.sg, target: { ...cfg }, plan, sets: applyPrescription(buildSets(st, cfg), plan) }
  })
  update(s => {
    s.active = { id: uid(), d: todayISO(), start: Date.now(), routineId, name: r ? r.name : t('Freestyle'), bw: bw || null, cur: 0, entries }
  })
  useUI.getState().stopRest()
  armStale()
  foldNav('/workout')
}
function FinishSummary({ w, prs, e1prs = [], close }) {
  const st = useStore(s => s.S)
  const exName = id => (EXIDX[id] || {}).n || id
  const cap = n => n.replace(/^./, c => c.toUpperCase())
  const topW = id => Math.max(0, ...((w.entries.find(e => e.id === id) || {}).sets || []).filter(isWork).map(s => s.w || 0))
  const preg = !!pregOf(st), kind = kindOfWorkout(w, st), n = setsDone(w)
  const load = loadOfWorkouts([w])
  // pregnancy: PRs are still recorded, just not celebrated (coach section 5.3)
  const best = preg ? [] : [...prs.map(id => t('{0}, {1}', cap(exName(id)), fmtNum(topW(id)) + ' ' + st.unit)), ...e1prs.map(p => t('{0}, estimated max {1}', cap(exName(p.id)), fmtNum(p.est) + ' ' + st.unit))]
  useEffect(() => { if (!preg) celebrate() }, [])
  const nums = [[Math.max(1, Math.round((w.end - w.start) / 60000)), t('min')], [n, t(n === 1 ? 'set' : 'sets')], ...(w.vol > 0 ? [[w.vol >= 10000 ? fmtNum(Math.round(w.vol / 100) / 10) + 'k' : fmtNum(Math.round(w.vol)), st.unit]] : [])]
  return <div className={'fin k-' + kind}>
    <div className="fin-top">
      <h1>{t('{0}, done', w.name)}</h1>
      <div className="fin-n">{nums.map(([v, u], i) => <p key={u} style={{ '--d': i }}><span className="d">{v}</span> {u}</p>)}</div>
      <Buddy kind={kind} mood="cheer" />
    </div>
    {preg && <div className="fin-card"><p className="d">{t('Great, you trained.')}</p></div>}
    {best.length > 0 && <div className="fin-card"><p className="d">{t('New best')}</p>{best.map(b => <p key={b}>{b}</p>)}</div>}
    <div className="fin-card"><p className="d">{t('What you just trained')}</p>
      <BodyMap colors={Object.fromEntries(Object.keys(load).map(m => [m, muscleColor(m)]))} body={bodyOf(st)} /></div>
    <div className="fin-foot"><Button variant="primary" onClick={() => { close(); nav('/home') }}>{t('Back home')}</Button></div>
  </div>
}
// One sheet ends a workout: the last effort, the working weights and "light session", then the summary.
function FinishSheet({ close, auto, last }) {
  const st = useStore(s => s.S)
  const [tops, setTops] = useState({})
  const [light, setLight] = useState(false)
  const A = st.active
  useEffect(() => { if (!A) close() }, [!A])
  if (!A) return null
  const done = A.entries.reduce((n, e) => n + e.sets.filter(x => x.done).length, 0)   // ticked, warm-ups included (matches the workout header)
  const total = A.entries.reduce((n, e) => n + e.sets.length, 0)
  const maxW = e => Math.max(0, ...e.sets.filter(isWork).map(x => x.w || 0))
  const loaded = A.entries.map((e, i) => ({ e, i })).filter(({ e }) => modeOf({ ...(e.target || {}), id: e.id }) === 'reps' && maxW(e) > 0)
  const finish = () => {
    update(s => { Object.entries(tops).forEach(([i, v]) => { s.active.entries[i].topW = v }) })
    const res = doFinishWorkout(light)
    ui().openSheet(c => <FinishSummary {...res} close={c} />, { kind: 'full', finish: true, onDismiss: () => nav('/home'), label: t('Workout complete!') })
    close()
  }
  return <>
    <h3>{auto ? t("That's the whole workout!") : t('Finish workout?')}</h3>
    {done < total && <p className="finleft"><Icon name="info" />{done === 0 ? t('Nothing logged yet') : t(total - done === 1 ? '{0} set still unchecked' : '{0} sets still unchecked', total - done)}</p>}
    {last && asksEffort(st, A.entries[last.idx], A.entries[last.idx]?.sets[last.i]) && <div className="card"><Effort idx={last.idx} i={last.i} /></div>}
    {loaded.length > 0 && <Section title={t('Next time starts from')}>
      {loaded.map(({ e, i }) => <div key={i} className="lrow">
        <span className="lrow-m"><span className="exn">{(EXIDX[e.id] || {}).n || e.id}</span></span>
        <Stepper value={tops[i] ?? maxW(e)} step={2.5} onChange={v => setTops(o => ({ ...o, [i]: v }))} />
      </div>)}
    </Section>}
    <div className="sect-b"><Row icon="moon" title={t('Light session, keep my targets')}><Switch checked={light} onChange={setLight} /></Row></div>
    <div className="sheet-foot"><Button variant="primary" onClick={finish}>{t('Finish workout')}</Button>
      <Button variant="ghost" onClick={close}>{t('Keep going')}</Button></div>
  </>
}
// `last`: the set that ended it, so its effort can still be asked for.
export function finishWorkout(auto = false, last) {
  if (!S().active || ui().sheets.some(x => x.finish)) return
  ui().openSheet(close => <FinishSheet close={close} auto={auto} last={last} />, { finish: true, label: t('Finish workout') })
}
function doFinishWorkout(light) {
  const st = S()
  const A = st.active
  if (!A) return
  const prs = []
  const e1prs = []
  A.entries.forEach(e => {
    const mx = Math.max(0, ...e.sets.filter(isWork).map(s => s.w))
    if (mx > 0 && mx > bestWeightFor(st, e.id)) prs.push(e.id)
    // A heavier estimate without a heavier top set is its own kind of progress —
    // same weight for more reps. Reported separately so it can't be read as a load PR.
    const rec = is1RMRecord(st, e.id, e)
    if (rec && !prs.includes(e.id)) e1prs.push({ id: e.id, ...rec })
  })
  const w = {
    id: A.id, d: A.d, start: A.start, end: Date.now(), routineId: A.routineId, name: A.name, bw: A.bw,
    // `target` (what the session prescribed) is kept alongside the sets: without it a
    // finished workout cannot say whether it hit its reps, and a timed session reads back
    // as "0 reps". It is what the progression engine works from.
    entries: A.entries.map(e => ({ id: e.id, sets: e.sets.map(cleanSet), topW: e.topW || null, target: e.target || null, ...(e.hold ? { hold: true } : {}) })).filter(e => e.sets.some(s => s.done)),
    prs
  }
  if (light) w.light = true
  w.vol = workoutVolume(w)
  update(s => {
    w.entries.forEach(e => {
      const mx = Math.max(0, ...e.sets.filter(isWork).map(x => x.w || 0), e.topW || 0)
      if (mx > 0) { const cur = s.exWeights[e.id]; if (!cur || mx > cur.w) s.exWeights[e.id] = { w: mx, d: w.d } }
    })
    s.workouts.push(w)
    s.active = null
  })
  useUI.getState().stopRest()
  cancelStale()
  beep(snd(), 880, 0.15); beep(snd(), 1100, 0.15, 0.18); beep(snd(), 1320, 0.3, 0.36)
  return { w, prs, e1prs }
}
