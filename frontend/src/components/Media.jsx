import { lazy, Suspense, useEffect, useState } from 'react'
import { imgSrc, gifSrc, mediaOf } from '../lib/exercises.js'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { EX3D } from '../lib/ex3d.js'
import { bodyOf } from '../lib/profile.js'
import Icon from './Icon.jsx'

// Its own chunk (three.js), fetched the first time a 3D exercise is opened.
const Media3D = lazy(() => import('./Media3D.jsx').catch(() => ({ default: NoMedia3D })))
function NoMedia3D({ onFail }) { useEffect(onFail, []); return null }

// Big autoplaying animation; tap toggles to the still frame. `compact` shrinks it (superset cards).
// Custom exercises have no media — the animation stays blank by design (issue #11).
// `minimizable` (workout view) adds a persistent minimize/expand control so the animation stops
// eating the screen; the chosen size is saved to settings and carries across exercises and
// future workouts (issue #12).
export default function Media({ ex: base, id, compact, minimizable }) {
  const ex = mediaOf(base, useStore(s => s.S))
  const [playing, setPlaying] = useState(true)
  const sex = useStore(s => bodyOf(s.S))
  const d3 = EX3D[base.id]
  const key3 = d3 && d3[0] + sex
  const [load3, setLoad3] = useState({})     // how loading ended: { key, ok }
  const is3d = !!d3 && load3.key === key3 && load3.ok
  const loading = !!d3 && load3.key !== key3
  // On a stalled network show the GIF after 10 s; the figure still takes over if it arrives.
  useEffect(() => {
    if (!loading) return
    const tm = setTimeout(() => setLoad3({ key: key3 }), 10000)
    return () => clearTimeout(tm)
  }, [loading, key3])
  // big by default (it's how you check form); Minimize shrinks it to a thumbnail beside the name
  const media = useStore(s => s.S.mediaSize) || 'full'
  const update = useStore(s => s.update)
  if (!ex.gif && !ex.wg) return null
  const mini = minimizable && media === 'thumb'
  const toggleSize = e => { e.stopPropagation(); update(s => { s.mediaSize = mini ? 'full' : 'thumb' }) }
  return (
    <div className={'exmedia' + (ex.wg ? ' wg' : '') + (is3d || loading ? ' is3d' : '') + (compact ? ' compact' : '') + (mini ? ' mini' : '')} id={id} onClick={mini ? toggleSize : is3d || loading ? undefined : () => setPlaying(p => !p)}
      role={mini ? 'button' : undefined} aria-label={mini ? t('Expand') : undefined}>
      {!is3d && !loading && (ex.wg ? <WgFrames ex={ex} playing={playing && !mini} /> : <img decoding="async" src={playing ? gifSrc(ex) : imgSrc(ex)} alt={ex.n} />)}
      {d3 && <Suspense fallback={<span className="ex3d" />}>
        <Media3D key={key3} clip={d3[0]} shares={d3[1]} sex={sex} playing={playing} label={ex.n}
          mistakes={is3d && !mini && !compact ? d3[2] : null} onTap={() => setPlaying(p => !p)} onPlay={() => setPlaying(true)}
          onReady={() => setLoad3({ key: key3, ok: true })} onFail={() => setLoad3({ key: key3 })} />
      </Suspense>}
      {loading && <span className="ex3dload" role="status" aria-label={t('Loading…')} />}
      {minimizable && !mini && (
        <button className="giftoggle" onClick={toggleSize}>
          <Icon name={mini ? 'expand' : 'minimize'} />{mini ? t('Expand') : t('Minimize')}
        </button>
      )}
      {!mini && !loading && (
        <span className="gifhint">
          <Icon name={playing ? 'pause' : 'play'} />{playing ? t('tap to pause') : t('tap to play')}
        </span>
      )}
    </div>
  )
}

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
