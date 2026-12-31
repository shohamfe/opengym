// One thing moves from where it was to where it will be: `from` grows or shrinks into `to()`,
// with View Transitions. Where they are missing (or motion is off) the change just happens.
let last
export function morph(name, from, change, to) {
  if (!document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return change()
  const de = document.documentElement, named = el => { if (el) el.style.viewTransitionName = name; return el }
  named(from)
  de.dataset.vt = name
  let end
  const vt = last = document.startViewTransition(async () => {
    await change()
    if (from) from.style.viewTransitionName = ''
    end = named(to())
  })
  vt.ready.catch(() => {})   // skipped, e.g. by a second tap: the change itself still happened
  vt.finished.finally(() => {
    if (end) end.style.viewTransitionName = ''
    if (last === vt) delete de.dataset.vt
  })
}
