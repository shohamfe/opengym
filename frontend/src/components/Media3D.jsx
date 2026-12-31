import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { ExercisePlayer, Library } from '../player3d/index.ts'
import { morph } from '../lib/morph.js'
import { t } from '../lib/i18n.js'
import { cap } from '../lib/format.js'
import Icon from './Icon.jsx'

// One library for every player, which also keeps the last few clips: an exercise that was
// fetched ahead (preload), or shown a moment ago, does not load again.
class Clips extends Library {
  clips = new Map()
  clip(id, sex) {
    const key = id + sex
    let c = this.clips.get(key)
    this.clips.delete(key)
    if (!c) { c = super.clip(id, sex); c.catch(() => this.clips.delete(key)) }
    this.clips.set(key, c)
    if (this.clips.size > 6) this.clips.delete(this.clips.keys().next().value)
    return c
  }
}
const lib = new Clips('3d')

// Everything the figure needs, ahead of time. Failing is fine, the real load will say so.
export async function preload(id, sex) {
  try {
    const { rig, prop, stationary, pieces = [], rigid = [] } = (await lib.clip(id, sex)).header
    new Image().src = lib.skin(sex)
    await Promise.all([lib.rig(rig), ...[prop, stationary, ...pieces.map(p => p[0]), ...rigid].filter(Boolean).map(n => lib.equipment(n))])
  } catch { /* offline */ }
}

// The exercise as a 3D figure: drag sideways to turn it, tap to see it on the whole screen, tap
// there to pause. Loaded lazily by Media, which shows a loader until onReady and the GIF after
// onFail. `mistakes` (null = none, or still loading): the big view switches between the correct
// form and each of them.
export default function Media3D({ clip, shares, sex, playing, label, color, ready, mistakes, onTap, onPlay, onReady, onFail }) {
  const box = useRef(null), big = useRef(null)
  const player = useRef(null)
  const live = useRef({})
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState(-1)       // index in mistakes, -1 = correct form
  const seen = useRef(true)
  const sync = () => player.current?.[live.current.playing && seen.current ? 'play' : 'pause']()

  // The card itself grows to the whole screen and shrinks back into its place.
  const show = (v, i = -1) => {
    const card = box.current.closest('.wk-stage, .exmedia'), page = () => big.current
    morph('fig', v ? card : page(), () => flushSync(() => { setOpen(v); setPick(i) }), v ? page : () => card)
    onPlay()
  }
  live.current = { playing, onReady, onFail, onTap: open ? onTap : () => show(true) }

  useEffect(() => {
    const canvas = document.createElement('canvas')
    box.current.append(canvas)
    let p, gone = false
    try {
      p = player.current = new ExercisePlayer(canvas, { data: '3d', accent: color, onMuscle: () => live.current.onTap() })
      p.library = lib
    } catch { canvas.remove(); live.current.onFail(); return }   // no WebGL
    p.load(clip, sex, shares).then(ok => { if (ok && !gone) live.current.onReady() }, () => { if (!gone) live.current.onFail() })
    // Off screen it would keep drawing and drain the battery.
    const io = new IntersectionObserver(([e]) => { seen.current = e.isIntersecting; sync() })
    io.observe(canvas)
    return () => {
      gone = true
      io.disconnect()
      player.current = null
      p.pause()
      setTimeout(() => {   // the sheet around it may still be sliding out
        p.dispose()
        p.renderer.forceContextLoss()   // phones allow only a few WebGL contexts at a time
        canvas.remove()
      }, 380)
    }
  }, [clip, sex])
  useEffect(sync, [playing])
  // the same canvas, moved: no second figure to load
  useLayoutEffect(() => {
    const canvas = player.current?.canvas
    if (!canvas) return
    player.current.fill = open ? .8 : 1
    ;(open ? big.current.querySelector('.fig-in') : box.current).append(canvas)
    canvas.style.touchAction = open ? 'none' : 'pan-y'   // OrbitControls sets none, which would trap page scrolling
    if (!open) return
    big.current.focus()
    const onKey = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); show(false) } }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [open, ready])
  const wrong = mistakes?.[pick]
  useEffect(() => { player.current?.compare(wrong ? { id: wrong[0], region: wrong[1] } : null) }, [wrong])
  const see = i => { setPick(i); onPlay() }

  return <>
    <span className="ex3d" ref={box} role="img" aria-label={label} />
    {ready && <span className="figbtns">
      <button aria-label={t('Enlarge')} onClick={() => show(true)}><Icon name="expand" /></button>
      {mistakes && <button className="wide" aria-label={t('Common mistakes')} onClick={() => show(true, 0)}><Icon name="warn" />{t('Mistakes')}</button>}
    </span>}
    {open && createPortal(<div className="big3d" ref={big} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}><i className="edge" /><i className="edge low" />
      <div className="row between"><h2 className="exn">{cap(label)}</h2>
        <button className="iconbtn" aria-label={t('Close')} onClick={() => show(false)}><Icon name="xmark" /></button></div>
      <div className="fig-in" />
      {mistakes && <div className="forms">
        <button className={pick < 0 ? 'on' : ''} aria-pressed={pick < 0} onClick={() => see(-1)}><Icon name="check" />{t('Correct form')}</button>
        {mistakes.map((m, i) => <button key={m[0]} className={'bad' + (pick === i ? ' on' : '')} aria-pressed={pick === i} onClick={() => see(i)}>{m[2]}</button>)}
      </div>}
    </div>, document.body)}
  </>
}
