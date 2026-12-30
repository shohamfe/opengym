// Pure helpers over the state object S (ported 1:1 from the vanilla app).
import { todayISO, isoOf, weekKey, fmtNum, weekOrder } from './format.js'
import { isCardio, isBodyweightEq, isUnilateralEx } from './exercises.js'
import { t } from './i18n.js'
import { isWork, setVolume, withTech } from './tech.js'
import { offWeeks } from './extras.js'

// How an exercise is logged (issue #16). This used to be derived from the body part alone,
// which meant a plank or a farmer's carry could only be timed by filing it under cardio.
// A routine entry can now say so explicitly:
//   reps   — weight × reps      sets look like { w, r }
//   time   — a work duration    sets look like { sec, w }   (w = 0 for bodyweight)
//   cardio — duration + speed   sets look like { min, speed }
// An entry without `mode` behaves exactly as before, so every existing plan, workout and
// plan file is read unchanged and nothing needs migrating.
export function modeOf(cfg) {
  const m = cfg && cfg.mode
  if (m === 'reps' || m === 'time' || m === 'cardio') return m
  return isCardio(cfg && cfg.id) ? 'cardio' : 'reps'
}
export const isTimed = cfg => modeOf(cfg) === 'time'

// Two flags that ride on top of a mode rather than making new ones (issues #31/#32), because
// "bodyweight" and "per side" are true of a rep set and of a timed hold alike:
//   bodyweight — the exercise carries no load of its own, so `w` means *added* weight and is
//                asked for only once you say there is some. Seeded from the equipment field.
//                Spelled out rather than `bw`, which a workout already uses for the weigh-in
//                it was logged at — two different things one letter apart is a bug waiting.
//   side       — the exercise is unilateral. You still log what you did: 16, the total across
//                both sides. The split is derived for planning ("8 per side"), never entered
//                — a number that sometimes means one side and sometimes both is the thing
//                that made this ambiguous in the first place, and one rep count that always
//                means the same thing beats two that need a legend.
// Both are absent on every plan, workout and backup written before they existed, and absent
// reads as false, so nothing needs migrating.
export const isBw = cfg => (cfg && cfg.bodyweight != null ? !!cfg.bodyweight : isBodyweightEq(cfg && cfg.id))
export const isPerSide = cfg => !!(cfg && cfg.side)
// What one side did, for display only. Half of an odd total is shown as it falls (8.5) rather
// than rounded away: it means the sides were not even, which is worth seeing.
export const sideReps = reps => (reps || 0) / 2
// Unilateral work moves in pairs, so its rep target steps by two — 16, 18, 20 — and a total
// that stayed odd would put a rep on one side and not the other.
export const repStep = cfg => (isPerSide(cfg) ? 2 : 1)

// mm:ss for a work duration — seconds alone read badly past a minute ("90 s" vs "1:30").
export function fmtSec(sec) {
  const n = Math.max(0, Math.round(Number(sec) || 0))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}

// How hard a set felt, if the profile logs it at all. Two scales for the same thing, kept in
// their own fields: RIR counts the reps still in the tank, RPE reads the same effort off a
// 10-point scale from the top (RPE 8 ≈ RIR 2). A set logged on one scale is never silently
// rewritten as the other — switching the setting changes what new sets ask for, nothing else.
// `min`..`max` is the range the stepper walks. RIR bottoms out at 0 (a set taken to failure);
// RPE bottoms out at 6, since the scale is only meaningful for working sets and anything
// lighter is a warm-up nobody rates.
export const EFFORT = {
  rir: { f: 'rir', hd: 'RIR', step: 0.5, min: 0, max: 10 },
  rpe: { f: 'rpe', hd: 'RPE', step: 0.5, min: 6, max: 10 }
}
// One tap of an effort stepper. Empty is not 0 — an unlogged effort must not become "went to
// failure" from one stray tap — so − on an empty cell leaves it empty, and + starts at the
// bottom of the scale and walks up from there in even steps. Stepping back off the bottom
// clears the cell again, so a mistap is undoable. null means "nothing logged"; the caller
// stores that by dropping the key rather than writing a null.
export function stepEffort(kind, cur, dir) {
  const e = EFFORT[kind]
  if (!e) return cur ?? null
  if (cur == null) return dir < 0 ? null : e.min
  const n = Math.round((cur + dir * e.step) * 100) / 100
  if (dir < 0 && n < e.min) return null
  // only the ceiling is enforced on the way up: a value typed below the floor (nothing stops
  // someone entering RPE 3) still steps in even increments instead of snapping to the floor.
  return dir > 0 ? Math.min(e.max, n) : Math.max(e.min, n)
}
// A typed effort is capped but not floored — clamping up while someone types "10" would turn
// the first keystroke into the floor and fight the input.
export const capEffort = (kind, v) =>
  (v == null || !EFFORT[kind] ? v : Math.min(EFFORT[kind].max, v))
// Which scale a profile logs. `showRir` is the boolean this replaced and is only consulted
// when the profile has no answer of its own — an explicit 'none' has to win over it, or a
// backup or another device that still carries the old flag would switch the column back on.
export const effortOf = S => {
  const e = S && S.effort
  return e === 'none' || EFFORT[e] ? e : (S && S.showRir ? 'rir' : 'none')
}
// The "(RIR 2)" / "(RPE 8)" tail on a set summary, empty when nothing was logged.
const effortTail = s => {
  const k = s.rir != null ? 'rir' : s.rpe != null ? 'rpe' : null
  return k ? ` (${EFFORT[k].hd} ${fmtNum(s[k])})` : ''
}

// One-line summary of a logged set. `cfg` carries the mode when the caller has it (a routine
// entry or a workout entry); passing an id alone keeps the old body-part behaviour.
export function setLabel(id, s, cfg, o) {
  const c = cfg || { id }
  const tail = o && o.effort === false ? '' : effortTail(s)
  const mode = modeOf(c)
  if (mode === 'cardio') return `${s.min || 0} min @ ${fmtNum(s.speed || 0)} km/h`
  if (mode === 'time') return fmtSec(s.sec) + (s.w > 0 ? ` · ${fmtNum(s.w)}` : '')
  // Bodyweight reads as what you did — "12", or "+10 × 12" once there is a belt involved —
  // rather than "0×12", which says a set was performed with no weight and means nothing.
  // A per-side set needs no mark here: the number logged is the total, the same as every
  // other set in the app.
  const reps = (s.r || 0) + (Array.isArray(s.lr) ? ` (L${s.lr[0]} R${s.lr[1]})` : '')
  const w = x => withTech(s, x)
  if (isBw({ ...c, id: c.id ?? id })) {
    const load = s.w > 0 ? `+${fmtNum(s.w)} × ` : ''
    return w(`${load}${reps}` + tail)
  }
  return w(`${fmtNum(s.w || 0)}×${reps}` + tail)
}
// Default config for a freshly added exercise.
export function defaultConfig(id, mode) {
  const m = mode || modeOf({ id })
  if (m === 'cardio') return { sets: 1, min: 20, speed: 8 }
  // Written only when it is true, so a barbell config is byte-for-byte what it was before
  // the flag existed and a plan file gains nothing it does not need.
  const bw = isBodyweightEq(id) ? { bodyweight: true } : {}
  if (m === 'time') return { sets: 3, sec: 45, weight: 0, mode: 'time', ...bw }
  // Unilateral reps are the total across both sides, so the default is 10 per side.
  if (isUnilateralEx(id)) return { sets: 3, reps: 20, weight: 0, mode: 'reps', side: true, ...bw }
  return { sets: 3, reps: 10, weight: 0, mode: 'reps', ...bw }
}

// One-time, marked by S.sideV: before `side` was seeded from the name, a one-arm row planned
// and logged as 10 meant 10 per arm. Flag those plans and logs and double their reps, so each
// number keeps meaning what was done, now as the total across both sides. Only configs that
// never chose (`side` absent) are touched; the sheet writes `side: false` when you turn it off.
// Returns how many plans/entries changed.
export function migrateSide(S) {
  if (S.sideV >= 1) return 0
  S.sideV = 1
  const dbl = x => (x > 0 ? x * 2 : x)
  const uni = c => c.side === undefined && modeOf(c) === 'reps' && isUnilateralEx(c.id)
  let n = 0
  ;(S.routines || []).forEach(r => (r.ex || []).forEach(c => {
    if (!uni(c)) return
    n++
    c.side = true
    for (const k of ['reps', 'repsMin', 'repsMax']) if (c[k] > 0) c[k] = dbl(c[k])
  }))
  ;[...(S.workouts || []), S.active].forEach(w => w && (w.entries || []).forEach(e => {
    if (!uni({ ...e.target, id: e.id })) return
    n++
    ;(e.sets || []).forEach(s => {
      s.r = dbl(s.r)
      if (s.partials) s.partials = dbl(s.partials)
      ;(s.parts || []).forEach(p => { p.r = dbl(p.r) })
    })
    if (e.target) {
      e.target = { ...e.target, side: true }
      for (const k of ['reps', 'repsMin', 'repsMax']) if (e.target[k] > 0) e.target[k] = dbl(e.target[k])
    }
  }))
  return n
}
// One-line summary of a planned exercise ("3 × 10 · 60 kg"), shared by the routine editor
// and the plan export so a mode is described the same way everywhere.
export function exLine(cfg, unit) {
  const mode = modeOf(cfg)
  const n = cfg.sets || 1
  // Added weight reads as added: "+10 kg" on a dip belt, "60 kg" on a barbell.
  const load = cfg.weight ? ' · ' + (isBw(cfg) ? '+' : '') + fmtNum(cfg.weight) + ' ' + unit : ''
  if (mode === 'cardio') return `${n} × ${cfg.min || 20} min @ ${fmtNum(cfg.speed || 8)} km/h`
  if (mode === 'time') return `${n} × ${fmtSec(cfg.sec || 45)}${load}`
  // This is the line with room for it, so the split is spelled out: "3 × 16 · 8/side".
  const split = isPerSide(cfg) ? ' · ' + t('{0}/side', fmtNum(sideReps(cfg.reps))) : ''
  return `${n} × ${cfg.reps}${load}${split}`
}

// Last session in one line that never needs truncating: ranges, not a list ("3 × 10–15 · 40–45 kg").
// The per-set detail lives in a sheet behind it.
export function lastLine(id, last, unit) {
  const c = { ...last.target, id }
  const mode = modeOf(c), sets = last.sets, n = sets.length
  const span = (f, fmt = fmtNum) => {
    const v = sets.map(s => Number(s[f]) || 0), lo = Math.min(...v), hi = Math.max(...v)
    return lo === hi ? fmt(lo) : fmt(lo) + '–' + fmt(hi)
  }
  const load = sets.some(s => s.w > 0) ? ' · ' + (isBw(c) ? '+' : '') + span('w') + ' ' + unit : ''
  if (mode === 'cardio') return `${n} × ${span('min')} min`
  if (mode === 'time') return `${n} × ${span('sec', fmtSec)}${load}`
  return `${n} × ${span('r')}${load}`
}

// Drop superset ids that no longer have an adjacent partner (after unlink/reorder/remove).
export function cleanupSg(ex) {
  ex.forEach((e, i) => {
    if (e.sg && !(ex[i - 1]?.sg === e.sg || ex[i + 1]?.sg === e.sg)) delete e.sg
  })
}
// Move one routine entry to another slot (clamped) — the move buttons and drag share it.
export function reorder(ex, from, to) {
  to = Math.max(0, Math.min(ex.length - 1, to))
  if (from === to) return
  ex.splice(to, 0, ...ex.splice(from, 1))
  cleanupSg(ex)
}
// A swapped-in exercise keeps the plan's shape; a load only means something on the same kit.
export function swapConfig(cfg, from, to) {
  if (isCardio(from) !== isCardio(to)) return defaultConfig(to.id)
  if (isCardio(to)) return { sets: cfg.sets, min: cfg.min, speed: cfg.speed }
  const out = {}
  for (const k of ['sets', 'mode', 'reps', 'sec', 'side', 'repsMin', 'repsMax', 'prog']) if (cfg[k] !== undefined) out[k] = cfg[k]
  out.weight = from.eq === to.eq ? cfg.weight || 0 : 0
  return out
}

export function lastEntryFor(S, exId) {
  for (let i = S.workouts.length - 1; i >= 0; i--) {
    if (S.workouts[i].light) continue   // a light session never seeds the next one
    const en = S.workouts[i].entries.find(e => e.id === exId)
    // `target` is what the session prescribed; finished workouts carry it so labels and the
    // progression engine can read a session back the way it was logged. Older workouts have
    // none — modeOf() falls back to the body part for them, which is what they were.
    // Working sets only, so a warm-up never shifts the positional prefill.
    if (en && en.sets.some(isWork)) return { d: S.workouts[i].d, sets: en.sets.filter(isWork), target: en.target || null, hold: !!en.hold }
  }
  return null
}
export function bestWeightFor(S, exId) {
  let best = 0
  S.workouts.forEach(w => w.entries.forEach(e => {
    if (e.id === exId) {
      e.sets.forEach(s => { if (isWork(s) && s.w > best) best = s.w })
      if (e.topW && e.topW > best) best = e.topW
    }
  }))
  return best
}
export function effectiveRoutineId(S, iso) {
  const ov = S.dayPlan[iso]
  if (ov === 'rest') return null
  if (ov && S.routines.some(r => r.id === ov)) return ov
  const wd = new Date(iso + 'T12:00:00').getDay()
  const id = S.week[wd] || null
  return id && S.rotate ? rotationPick(S, iso) || id : id
}
// Rotation order: the week plan's routines, each once, in week order (Mon Push, Wed Pull,
// Fri Legs → Push, Pull, Legs).
export function rotationOrder(S) {
  const ids = []
  weekOrder(S.weekStart).forEach(d => { const id = S.week[d]; if (id && !ids.includes(id) && S.routines.some(r => r.id === id)) ids.push(id) })
  return ids
}
// With rotation on, training days stay where the week plan puts them, but each one gets the
// routine after the last one trained, so a missed day moves the plan instead of skipping it.
function rotationPick(S, iso) {
  const today = todayISO()
  const order = rotationOrder(S)
  if (iso < today || order.length < 2) return null
  const lastW = [...S.workouts].reverse().find(w => order.includes(w.routineId))
  if (!lastW) return null
  if (lastW.d === today && iso === today) return lastW.routineId
  let k = 0   // plain training days between now and iso still to come
  for (const d = new Date(today + 'T12:00:00'); isoOf(d) < iso; d.setDate(d.getDate() + 1)) {
    const x = isoOf(d)
    if (x !== lastW.d && S.dayPlan[x] === undefined && S.week[d.getDay()]) k++
  }
  return order[(order.indexOf(lastW.routineId) + 1 + k) % order.length]
}
// Plates on each side of a standard bar (20 kg / 45 lb), heaviest first. `rest` is what
// no plate can make up; `bar` replaces the standard bar's weight. null when the weight is the bar or less.
const PLATES = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] }
export function platesPerSide(total, unit, bar) {
  const lb = unit === 'lb'
  let left = Math.round((total - (bar ?? (lb ? 45 : 20))) / 2 * 100) / 100
  if (!(left > 0)) return null
  const plates = []
  for (const p of PLATES[lb ? 'lb' : 'kg']) while (left >= p) { plates.push(p); left = Math.round((left - p) * 100) / 100 }
  return { plates, rest: left }
}
export function effectiveRoutine(S, iso) {
  const id = effectiveRoutineId(S, iso)
  return id ? S.routines.find(r => r.id === id) || null : null
}
export function buildSets(S, cfg) {
  const last = lastEntryFor(S, cfg.id)
  const n = Math.max(1, cfg.sets || 1)
  const mode = modeOf(cfg)
  const sets = []
  // Last time's set at the same position, falling back to its final set when the plan grew.
  const prevAt = i => (last ? (last.sets[i] || last.sets[last.sets.length - 1]) : null)

  if (mode === 'cardio') {
    for (let i = 0; i < n; i++) {
      const prev = prevAt(i)
      sets.push({ min: prev ? prev.min : (cfg.min || 20), speed: prev ? prev.speed : (cfg.speed || 8), done: false })
    }
    return sets
  }
  if (mode === 'time') {
    for (let i = 0; i < n; i++) {
      // Only carry a previous value over when it came from a timed set — switching an
      // exercise from reps to time must not seed the duration from a rep count.
      const prev = prevAt(i)
      const carried = prev && prev.sec > 0 ? prev : null
      sets.push({ sec: carried ? carried.sec : (cfg.sec || 45), w: carried ? (carried.w || 0) : (cfg.weight || 0), done: false })
    }
    return sets
  }
  const conf = S.exWeights[cfg.id]
  for (let i = 0; i < n; i++) {
    const prev = prevAt(i)
    const usable = prev && prev.r > 0 ? prev : null
    const w = conf && conf.w > 0 ? conf.w : (usable ? usable.w : cfg.weight)
    sets.push({ w, r: usable ? usable.r : cfg.reps, done: false })
  }
  return sets
}
export function workoutVolume(w) {
  let v = 0
  // No special case for unilateral work: a per-side set logs its total, so both sides are
  // already in the rep count that arrives here.
  w.entries.forEach(e => e.sets.forEach(s => { v += setVolume(s) }))
  return v
}
export function setsDone(w) {
  let n = 0
  w.entries.forEach(e => e.sets.forEach(s => { if (isWork(s)) n++ }))
  return n
}
export function setsDoneActive(A) {
  let n = 0
  if (A) A.entries.forEach(e => e.sets.forEach(s => { if (isWork(s)) n++ }))
  return n
}
export const lastBW = S => (S.bodyweight.length ? S.bodyweight[S.bodyweight.length - 1] : null)

// Group consecutive items sharing a superset id (sg) into "units" of indices.
// items may be routine exercises ({sg}) or active-workout entries ({sg}).
export function supersetUnits(items) {
  const units = []
  items.forEach((e, i) => {
    const prev = items[i - 1]
    if (i > 0 && e.sg && prev && prev.sg && e.sg === prev.sg) units[units.length - 1].push(i)
    else units.push([i])
  })
  return units
}
export function unitOf(units, idx) { return units.find(u => u.includes(idx)) || [idx] }

export function streakWeeks(S) {
  if (!S.workouts.length) return 0
  const weeks = new Set(S.workouts.map(w => weekKey(w.d, S.weekStart)))
  const off = offWeeks(S)
  let streak = 0
  const cur = new Date()
  for (let i = 0; i < 520; i++) {
    const wk = weekKey(isoOf(cur), S.weekStart)
    if (weeks.has(wk)) streak++
    else if (i > 0 && !off.has(wk)) break
    cur.setDate(cur.getDate() - 7)
  }
  return streak
}
