import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { kindOfWorkout } from '../lib/kind.js'
import { clock, useElapsed } from '../lib/clock.js'
import { foldNav } from '../lib/nav.js'
import { t } from '../lib/i18n.js'
import Icon from './Icon.jsx'
import Buddy from './Buddy.jsx'

const TABS = [['home', 'house', 'Home'], ['plan', 'calendar', 'Plan'], ['stats', 'chart', 'Stats'], ['library', 'dumbbell', 'Exercises']]

export default function TabBar() {
  const nav = useNavigate()
  const path = useLocation().pathname
  const active = useStore(s => s.S.active)
  const user = useStore(s => s.user)
  const isGuest = useStore(s => s.isGuest())
  const authed = !!user || isGuest
  // Only the four main screens carry the bar; everything deeper has its own back button.
  const i = authed ? TABS.findIndex(([k]) => path === '/' + k) : -1
  const running = authed && !!active && path !== '/workout'
  useEffect(() => {
    const c = document.body.classList
    c.toggle('notabs', i < 0); c.toggle('running', running)
    return () => c.remove('notabs', 'running')
  }, [i < 0, running])

  return <>
    {running && <Resume A={active} onClick={() => foldNav('/workout')} />}
    {i >= 0 && <nav id="tabbar" aria-label={t('Main')}>
      <div className="ind" style={{ '--i': i }} />
      {TABS.map(([k, icon, label], j) => <button key={k} className={i === j ? 'on' : ''} aria-current={i === j ? 'page' : undefined} onClick={() => nav('/' + k)}>
        <Icon name={icon} /><span>{t(label)}</span></button>)}
    </nav>}
  </>
}

// The workout you left running: its time, or what is left of the rest or the timed set.
function Resume({ A, onClick }) {
  const S = useStore(s => s.S)
  const work = useUI(s => s.work), timer = useUI(s => s.timer), cd = work || timer
  const elapsed = useElapsed(A.start)
  const kind = kindOfWorkout(A, S)
  return <button className={'resume k-' + kind} onClick={onClick}>
    <Buddy kind={kind} mood={cd ? 'rest' : 'open'} size={48} />
    <span className="nm">{work ? work.label : cd ? t('Rest') : t('{0} is running', A.name)}</span>
    <span className="d">{cd ? clock(cd.left) : elapsed}</span>
  </button>
}
