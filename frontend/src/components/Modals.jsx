import { useEffect, useLayoutEffect, useRef } from 'react'
import { useUI } from '../store/useUI.js'

// A closed sheet is gone from the state at once. What slides out is the element React just let go
// of, put back as it was: a copy would have to load its pictures again, mid-move.
function leave(el) {
  const top = el.querySelector('.sheet')?.scrollTop
  queueMicrotask(() => {
    if (el.isConnected) return   // StrictMode's rehearsal, not a real close
    el.className = 'mghost'; el.inert = true
    document.body.append(el)
    const sheet = el.querySelector('.sheet')
    if (sheet) { sheet.scrollTop = top; sheet.style.transition = '' }
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('out')))
    setTimeout(() => el.remove(), 360)
  })
}

// One bottom sheet (or centered dialog) with swipe-to-dismiss.
function Sheet({ sheet }) {
  const { closeSheet } = useUI.getState()
  const ref = useRef(null)
  const root = useRef(null)
  const drag = useRef({ startY: null, delta: 0 })
  useLayoutEffect(() => () => leave(root.current), [])

  const onTouchStart = e => {
    const el = ref.current
    // a gesture that begins on a slider (or opted-out control) belongs to that control,
    // not to the sheet's swipe-to-dismiss — so it keeps working while you drag
    if (e.target.closest && e.target.closest('input[type=range], [data-nodrag]')) {
      drag.current = { startY: null, delta: 0 }
      return
    }
    // by the grab bar it can be pulled at any scroll position, elsewhere only from the top
    const y = e.touches[0].clientY, grab = y - el.getBoundingClientRect().top < 44
    drag.current = { startY: grab || el.scrollTop <= 0 ? y : null, grab, delta: 0, at: e.timeStamp }
  }
  const onTouchMove = e => {
    const el = ref.current, d = drag.current
    if (d.startY === null) return
    d.delta = e.touches[0].clientY - d.startY
    if (d.delta > 0 && (d.grab || el.scrollTop <= 0)) {
      e.preventDefault()
      el.style.transition = 'none'
      el.style.transform = `translateY(${d.delta}px)`
    } else d.delta = 0
  }
  const onTouchEnd = e => {
    const el = ref.current, d = drag.current
    if (d.startY === null) return
    // far enough or a quick flick: it leaves from where the finger let go
    if (d.delta > 90 || d.delta > 24 && d.delta / (e.timeStamp - d.at) > .5) dismiss()
    else { el.style.transition = ''; el.style.transform = '' }
    d.startY = null
  }

  // non-passive touchmove so preventDefault works (bottom sheets only; centered dialogs have no ref)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => el.removeEventListener('touchmove', onTouchMove)
  }, [])

  const close = () => closeSheet(sheet.id)
  const dismiss = () => { close(); sheet.onDismiss && sheet.onDismiss() }
  if (sheet.kind === 'center') {
    return (
      <div ref={root}>
        <div className="mback" onClick={dismiss} /><i className="edge dim" />
        <div className="center" role="dialog" aria-modal="true" aria-label={sheet.label}>{sheet.render(close)}</div>
      </div>
    )
  }
  if (sheet.kind === 'full') {
    return <div ref={root}><div className="fullscreen" role="dialog" aria-modal="true" aria-label={sheet.label}>{sheet.render(close)}</div><i className="edge page" /><i className="edge page low" /></div>
  }
  return (
    <div ref={root}>
      <div className="mback" onClick={dismiss} /><i className="edge dim" />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={sheet.label} ref={ref} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="grab" />
        {sheet.render(close)}
      </div>
      <i className="edge" />
    </div>
  )
}

export default function Modals() {
  const sheets = useUI(s => s.sheets)

  // lock the page behind any open sheet. Not by pinning <body> with position:fixed: in the
  // iOS Home Screen app that shrank the viewport and left a strip under every sheet.
  useEffect(() => {
    if (!sheets.length) return
    const h = document.documentElement.style
    h.overflow = 'hidden'
    return () => { h.overflow = '' }
  }, [sheets.length > 0])

  // Escape closes the top sheet the same way a backdrop tap does
  useEffect(() => {
    if (!sheets.length) return
    const onKey = e => {
      if (e.key !== 'Escape') return
      const top = sheets[sheets.length - 1]
      useUI.getState().closeSheet(top.id); top.onDismiss && top.onDismiss()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [sheets])

  if (!sheets.length) return null
  return (
    <div id="modal-root" className="open">
      {sheets.map(s => <Sheet key={s.id} sheet={s} />)}
    </div>
  )
}
