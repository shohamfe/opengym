// A workout's colour and character: push, pull or legs. Saved on the routine once picked
// (`r.kind`), read off the muscles it trains until then.
import { loadOfRoutine, loadOfWorkouts } from './muscles.js'

export const KINDS = ['push', 'pull', 'legs']
export const KIND_NAME = { push: 'Push', pull: 'Pull', legs: 'Legs' }
const OF = {
  chest: 'push', deltoids: 'push', triceps: 'push', serratus: 'push',
  'upper-back': 'pull', trapezius: 'pull', biceps: 'pull', forearm: 'pull', 'lower-back': 'pull',
  quadriceps: 'legs', hamstring: 'legs', gluteal: 'legs', calves: 'legs', adductors: 'legs', tibialis: 'legs', 'hip-flexors': 'legs',
}
/** The colour of a muscle; the core belongs to no split, so it gets its own. */
export const muscleColor = m => `var(--${OF[m] || 'sky'})`

const heaviest = load => {
  const n = { push: 0, pull: 0, legs: 0 }
  for (const m in load) if (OF[m]) n[OF[m]] += load[m]
  return KINDS.reduce((a, k) => (n[k] > n[a] ? k : a), 'push')
}
export const kindOf = r => KINDS.includes(r?.kind) ? r.kind : heaviest(loadOfRoutine(r))
// A finished or running workout wears its routine's colour; a freestyle one, that of what was done.
export const kindOfWorkout = (w, S) => {
  const r = S.routines.find(x => x.id === w.routineId)
  if (r) return kindOf(r)
  const load = loadOfWorkouts([w])
  return heaviest(Object.keys(load).length ? load : loadOfRoutine({ ex: w.entries.map(e => ({ id: e.id, sets: 1 })) }))
}
