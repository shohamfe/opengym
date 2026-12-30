import { useEffect, useRef } from 'react'
import { ExercisePlayer } from '../player3d/index.ts'

const BASE = '3d'

// The exercise as a 3D figure: drag sideways to turn it, tap to pause. Loaded lazily by Media,
// which keeps the GIF on screen until onReady, so a failed load simply stays on the GIF.
export default function Media3D({ clip, shares, sex, playing, label, onTap, onReady }) {
  const box = useRef(null)
  const player = useRef(null)
  const live = useRef({})
  live.current = { playing, onTap, onReady }
  const seen = useRef(true)
  const sync = () => player.current?.[live.current.playing && seen.current ? 'play' : 'pause']()

  useEffect(() => {
    const canvas = document.createElement('canvas')
    box.current.append(canvas)
    let p, gone = false
    try {
      p = player.current = new ExercisePlayer(canvas, { data: BASE, onMuscle: () => live.current.onTap() })
    } catch { canvas.remove(); return }   // no WebGL
    canvas.style.touchAction = 'pan-y'   // OrbitControls sets none, which would trap page scrolling
    p.load(clip, sex, shares).then(ok => { if (ok && !gone) live.current.onReady() }, () => {})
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

  return <span className="ex3d" ref={box} role="img" aria-label={label} />
}
