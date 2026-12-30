import { lazy, Suspense, useEffect, useState } from 'react'
import { imgSrc, gifSrc, mediaOf } from '../lib/exercises.js'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { EX3D } from '../lib/ex3d.js'
import { bodyOf } from '../lib/profile.js'
import { kindOf } from '../lib/kind.js'
import Icon from './Icon.jsx'
import Buddy from './Buddy.jsx'

// Its own chunk (three.js), fetched the first time a 3D exercise is opened.
const Media3D = lazy(() => import('./Media3D.jsx').catch(() => ({ default: NoMedia3D })))
// Fetches the 3D of an exercise before it is opened, so the switch to it does not wait.
export const preload3D = (id, S) => { if (EX3D[id]) import('./Media3D.jsx').then(m => m.preload(EX3D[id][0], bodyOf(S))).catch(() => {}) }
function NoMedia3D({ onFail }) { useEffect(onFail, []); return null }

// Big autoplaying animation; tap pauses it. Always on white, the figures and the GIFs are drawn for it.
// Custom exercises have no media — the animation stays blank by design (issue #11).
// `stage`: fills its parent (the top of the workout screen). The 3D figure wears the colour of
// `kind`, or of what the exercise trains.
export default function Media({ ex: base, stage, kind }) {
  const ex = mediaOf(base, useStore(s => s.S))
  const [playing, setPlaying] = useState(true)
  const sex = useStore(s => bodyOf(s.S))
  const d3 = EX3D[base.id]
  const key3 = d3 && d3[0] + sex
  const [load3, setLoad3] = useState({})     // how loading ended: { key, ok }
  const is3d = !!d3 && load3.key === key3 && load3.ok
  const loading = !!d3 && load3.key !== key3
  const wears = kind || kindOf({ ex: [{ id: base.id, sets: 1 }] })
  // On a stalled network show the GIF after 10 s; the figure still takes over if it arrives.
  useEffect(() => {
    if (!loading) return
    const tm = setTimeout(() => setLoad3({ key: key3 }), 10000)
    return () => clearTimeout(tm)
  }, [loading, key3])
  if (!ex.gif && !ex.wg) return null
  const toggle = () => setPlaying(p => !p)
  return (
    <div className={(stage ? 'exstage' : 'exmedia') + (ex.wg ? ' wg' : '') + (is3d || loading ? ' is3d' : '')} onClick={is3d || loading ? undefined : toggle}>
      {!is3d && !loading && (ex.wg ? <WgFrames ex={ex} playing={playing} /> : <img decoding="async" src={playing ? gifSrc(ex) : imgSrc(ex)} alt={ex.n} />)}
      {d3 && <Suspense fallback={<span className="ex3d" />}>
        <Media3D key={key3} clip={d3[0]} shares={d3[1]} sex={sex} playing={playing} label={ex.n} color={FIG[wears]} ready={is3d}
          mistakes={is3d ? d3[2] : null} onTap={toggle} onPlay={() => setPlaying(true)}
          onReady={() => setLoad3({ key: key3, ok: true })} onFail={() => setLoad3({ key: key3 })} />
      </Suspense>}
      {d3 && <RepLoader kind={wears} on={loading} />}
    </div>
  )
}
// While the figure loads, the workout's character does the reps. It stays a moment to fade out.
function RepLoader({ kind, on }) {
  const [gone, setGone] = useState(false)
  useEffect(() => { if (on) return setGone(false); const tm = setTimeout(() => setGone(true), 250); return () => clearTimeout(tm) }, [on])
  if (!on && gone) return null
  return <span className={'reps k-' + kind + (on ? '' : ' out')} role="status" aria-label={t('Loading…')}><span>
    <Buddy kind={kind} mood="cheer" />
    <svg viewBox="0 0 200 40" aria-hidden="true"><path d="M8 20h184" /><rect x="22" y="3" width="13" height="34" rx="5" /><rect x="165" y="3" width="13" height="34" rx="5" /><rect x="38" y="9" width="9" height="22" rx="4" /><rect x="153" y="9" width="9" height="22" rx="4" /></svg>
  </span></span>
}
// deeper than the workout colours: they have to read on white, under the figure's lighting
const FIG = { pull: 0x6d49ff, push: 0xff8a00, legs: 0x0fae74 }

// Workout Guide line art (pregnancy built-ins): three still frames looped with CSS, white
// figure on a dark tile, inverted in light theme (design.md). Shown unmodified (CC BY-SA 4.0).
const wgSrc = (ex, n) => 'media/wg/' + ex.wg + '-' + n + '.png'
function WgFrames({ ex, playing }) {
  if (!playing) return <img decoding="async" src={wgSrc(ex, 1)} alt={ex.n} />
  return <span className="wgloop" role="img" aria-label={ex.n}>
    {[1, 2, 3].map(n => <img key={n} decoding="async" src={wgSrc(ex, n)} alt="" />)}
  </span>
}

export function Thumb({ ex: base }) {
  const ex = mediaOf(base, useStore(s => s.S))
  if (ex.wg) return <img className="thumb wg" loading="lazy" decoding="async" src={wgSrc(ex, 1)} alt="" />
  if (ex.ico) return <div className="thumb thumb-x"><Icon name={ex.ico} /></div>
  if (!ex.img) return <div className="thumb thumb-x"><Icon name="dumbbell" /></div>
  return <img className="thumb" loading="lazy" decoding="async" src={imgSrc(ex)} alt="" />
}

// "Machine 12": the number on the machine in the user's gym, set in the exercise details.
export function MachineNo({ id }) {
  const no = useStore(s => s.S.machines?.[id])
  return no ? <span className="tag mno">{t('Machine {0}', no)}</span> : null
}
