import { useEffect, useRef, useState } from 'react'
import { ExercisePlayer } from '../player3d/index.ts'
import { t } from '../lib/i18n.js'
import Icon from './Icon.jsx'

const BASE = '3d'

// The exercise as a 3D figure: drag sideways to turn it, tap to pause. Loaded lazily by Media,
// which shows a loader until onReady and the GIF after onFail. `mistakes` (null = hidden) adds a
// button that opens a row to switch between the correct form and each common mistake.
export default function Media3D({ clip, shares, sex, playing, label, color, mistakes, onTap, onPlay, onReady, onFail }) {
  const box = useRef(null)
  const player = useRef(null)
  const live = useRef({})
  live.current = { playing, onTap, onReady, onFail }
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState(-1)       // index in mistakes, -1 = correct form
  const seen = useRef(true)
  const sync = () => player.current?.[live.current.playing && seen.current ? 'play' : 'pause']()

  useEffect(() => {
    const canvas = document.createElement('canvas')
    box.current.append(canvas)
    let p, gone = false
    try {
      p = player.current = new ExercisePlayer(canvas, { data: BASE, accent: color, onMuscle: () => live.current.onTap() })
    } catch { canvas.remove(); live.current.onFail(); return }   // no WebGL
    canvas.style.touchAction = 'pan-y'   // OrbitControls sets none, which would trap page scrolling
    p.load(clip, sex, shares).then(ok => { if (ok && !gone) live.current.onReady() }, () => { if (!gone) live.current.onFail() })
    // Off screen it would keep drawing and drain the battery.
    const io = new IntersectionObserver(([e]) => { seen.current = e.isIntersecting; sync() })
    io.observe(canvas)
    return () => {
      gone = true
      io.disconnect()
      p.dispose()
      p.renderer.forceContextLoss()   // phones allow only a few WebGL contexts at a time
      player.current = null
      canvas.remove()
    }
  }, [clip, sex])
  useEffect(sync, [playing])
  const wrong = mistakes?.[pick]
  useEffect(() => { player.current?.compare(wrong ? { id: wrong[0], region: wrong[1] } : null) }, [wrong])
  const show = i => { setPick(i); onPlay() }

  return <>
    <span className="ex3d" ref={box} role="img" aria-label={label} />
    {open && mistakes && <div className="chips ex3dforms">
      <button className="chip" aria-label={t('Close')} onClick={() => { setOpen(false); show(-1) }}><Icon name="xmark" /></button>
      <button className={'chip nocap' + (pick < 0 ? ' on' : '')} aria-pressed={pick < 0} onClick={() => show(-1)}><Icon name="check" />{t('Correct form')}</button>
      {mistakes.map((m, i) => <button key={m[0]} className={'chip nocap bad' + (pick === i ? ' on' : '')} aria-pressed={pick === i} onClick={() => show(i)}>{m[2]}</button>)}
    </div>}
    {!open && mistakes && <button className="mispill" aria-label={t('Common mistakes')} onClick={() => { setOpen(true); show(0) }}><Icon name="warn" />{t('Mistakes')}</button>}
  </>
}
