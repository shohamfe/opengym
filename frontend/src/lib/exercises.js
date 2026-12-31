import { EXDB as ALL } from './exercises-data.js'
import { t } from './i18n.js'
import { isFemale } from './profile.js'

// Female media (design §1.4): "X (female)" is a picture of X (or "X (male)"), not another
// exercise. Map base id -> female entry, keep the female rows out of the lists, and drop the
// model's sex from every displayed name. Ids, history and progression stay on the base.
const byName = {}
ALL.forEach(e => { byName[e.n] = e })
export const FEMALE_OF = {}
ALL.forEach(e => {
  const m = / \(female\)$/.test(e.n) && e.n.slice(0, -9)
  const base = m && (byName[m] || byName[m + ' (male)'])
  if (base) FEMALE_OF[base.id] = e
})
ALL.forEach(e => { e.n = e.n.replace(/ \((male|female)\)$/, '') })
const variants = new Set(Object.values(FEMALE_OF).map(e => e.id))
export const EXDB = ALL.filter(e => !variants.has(e.id))
export const EXIDX = {}
ALL.forEach(e => { EXIDX[e.id] = e })   // variants stay resolvable (old logs, mediaOf)

// The media to show for an exercise: the female variant's picture for a female profile when
// one exists, otherwise the exercise itself.
export const mediaOf = (ex, S) => {
  const f = isFemale(S) && FEMALE_OF[ex.id]
  return f ? { ...ex, img: f.img, gif: f.gif } : ex
}
export const BODYPARTS = [...new Set(EXDB.map(e => e.bp))].sort()

// Equipment options present in a given list of exercises, most common first (issue #6).
// Deriving them from the *already filtered* list keeps the chip row short and means
// every body-part × equipment combination on screen has results behind it.
export function equipmentOf(list) {
  const c = {}
  list.forEach(e => { if (e.eq) c[e.eq] = (c[e.eq] || 0) + 1 })
  return Object.keys(c).sort((a, b) => c[b] - c[a] || (a < b ? -1 : 1))
}

// Custom (user-created) exercises live in synced state S.customEx (issue #11) and are
// merged into the id index here so every EXIDX[id] lookup keeps working unchanged.
let customIds = []
export function registerCustom(list) {
  customIds.forEach(id => delete EXIDX[id])
  customIds = (list || []).map(e => e.id)
  ;(list || []).forEach(e => { EXIDX[e.id] = e })
}
// Full searchable catalogue — customs first so your own exercises are easy to find.
export const allExercises = st => [...(st.customEx || []), ...EXDB]

// How a machine is labelled in the gym: "12", "12A". Typed loosely ("#12 a"), kept as one form.
export const machineNo = v => String(v ?? '').replace(/[\s#]/g, '').toUpperCase()
// Free weights and bodyweight have none. A custom exercise doesn't say what it is done on, so it may.
const ON_MACHINE = /machine|cable|bike|ergometer|custom/
/** The number to show: '' when it has none yet, null when there is nothing to show (or it is off in Settings). */
export const machineOf = (S, ex) => S.machineNos !== false && ON_MACHINE.test(ex.eq) ? machineNo(S.machines?.[ex.id]) : null
export const setMachine = (S, id, v) => { S.machines ||= {}; const no = machineNo(v); if (no) S.machines[id] = no; else delete S.machines[id] }
export const MACHINE_INPUT = { maxLength: 8, autoCapitalize: 'characters', autoCorrect: 'off', autoComplete: 'off', spellCheck: false, enterKeyHint: 'done' }

// Text search over a list of exercises. A number (12, #12, 12A) also finds the exercises on that
// machine in the user's gym (S.machines: exercise id -> number), and puts them first.
export function searchExercises(list, q, S) {
  const ql = q.toLowerCase().trim()
  if (!ql) return list
  const no = machineNo(q)
  const onMachine = no ? list.filter(e => machineOf(S, e) === no) : []
  return [...onMachine, ...list.filter(e => !onMachine.includes(e) &&
    (e.n.toLowerCase().includes(ql) || e.tg.includes(ql) || e.eq.includes(ql) || (e.desc || '').toLowerCase().includes(ql)))]
}

// Media normally sits next to the app (img/ and gif/, mounted into the web container).
// A build can point them somewhere else — the demo build pulls them off a CDN instead of
// shipping ~140 MB of images into the deployment.
const IMG_BASE = import.meta.env.VITE_IMG_BASE || 'img/'
const GIF_BASE = import.meta.env.VITE_GIF_BASE || 'gif/'
export const imgSrc = ex => IMG_BASE + ex.img
export const gifSrc = ex => GIF_BASE + ex.gif

// Cardio exercises log time + speed instead of weight × reps.
export const isCardio = idOrEx => (typeof idOrEx === 'string' ? EXIDX[idOrEx] : idOrEx)?.bp === 'cardio'

// Exercises the dataset already knows carry no external load (issue #32) — a quarter of the
// catalogue. This seeds the `bw` flag on a fresh config so a push-up never asks for a weight
// nobody was going to enter. It is only the default: the flag lives on the config, so a dip
// done with a belt can turn it off and a custom exercise can turn it on.
export const isBodyweightEq = idOrEx =>
  (typeof idOrEx === 'string' ? EXIDX[idOrEx] : idOrEx)?.eq === 'body weight'

// Exercises worked one arm or one leg at a time, read off the name: "one arm row", "single
// leg deadlift", lunges, split squats, step-ups, pistols. Seeds the `side` flag the same way
// the equipment seeds `bodyweight`; the config can still turn it off.
const UNI = /\b(one|single)[ -](arm|leg)\b|\bone[ -]legged\b|\bunilateral\b|\blunge|\bsplit squat|\bstep[- ]?up\b|\bpistol\b/i
export const isUnilateralEx = idOrEx => {
  const ex = typeof idOrEx === 'string' ? EXIDX[idOrEx] : idOrEx
  return !!ex && ex.bp !== 'cardio' && UNI.test(ex.n || '')
}

// An id that resolves to nothing — a plan file built against a different exercise dataset,
// a custom exercise deleted on another device before the sync arrived — still has to
// render. A placeholder keeps it visible (and removable) instead of taking the whole view
// down on the first `ex.n`.
export const exOr = id => EXIDX[id] ||
  { id, n: t('Unknown exercise'), bp: '', tg: '', eq: '', sm: [], st: [], missing: true }
