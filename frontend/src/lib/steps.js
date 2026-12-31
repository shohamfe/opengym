// The order a workout is done in. A step is one press of the big button: a set, or one drop /
// mini-set inside it. While training, a part carries `done`; finishing strips it (cleanSet).
import { PARTS_TECH } from './tech.js'
import { supersetUnits, unitOf } from './history.js'

export const partsIn = s => (PARTS_TECH.includes(s.tech) && s.parts) || []
/** [{ i, j }]: set i, or part j of it (j null for the set itself). */
export const stepsOf = e => e.sets.flatMap((s, i) => [{ i, j: null }, ...partsIn(s).map((_, j) => ({ i, j }))])
export const stepDone = (e, { i, j }) => { const s = e.sets[i]; return !!s.done && (j == null || partsIn(s)[j]?.done !== false) }
export const openStep = e => stepsOf(e).find(x => !stepDone(e, x)) || null
export const exDone = e => e.sets.length > 0 && !openStep(e)

/** Tick or untick a step in place. A set's parts wait for their own press. */
export function tick(e, { i, j }, on = true) {
  const s = e.sets[i]
  if (j != null) { s.parts[j].done = on; return }
  s.done = on
  partsIn(s).forEach(p => { p.done = false })
}

/**
 * What comes after a step of entry `idx` was ticked: { idx, rest }, or null when everything is done.
 * Supersets alternate, and rest only once the round is over. Between the parts of one set the rest
 * is the technique's own: none for a drop, a few breaths for myo-reps and rest-pause.
 */
export function nextUp(entries, idx, { i }, restSec) {
  const e = entries[idx], open = openStep(e)
  if (open && open.i === i && open.j != null) return { idx, rest: { myo: 20, rp: 15 }[e.sets[i].tech] || 0 }
  const unit = unitOf(supersetUnits(entries), idx), at = unit.indexOf(idx)
  const inUnit = [...unit.slice(at + 1), ...unit.slice(0, at + 1)].find(k => !exDone(entries[k]))
  if (inUnit != null) return { idx: inUnit, rest: unit.indexOf(inUnit) > at ? 0 : restSec }
  const rest = [...entries.keys()], after = [...rest.slice(idx + 1), ...rest.slice(0, idx)].find(k => entries[k].sets.length && !exDone(entries[k]))
  return after == null ? null : { idx: after, rest: restSec }
}
