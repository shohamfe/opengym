import { useEffect, useRef } from 'react'
import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { bindUI } from './components/ui.jsx'
import { setLang, t, useLang } from './lib/i18n.js'
import { setNav } from './lib/nav.js'
import { useWakeLock } from './lib/wakelock.js'
import { launchPrompts } from './lib/prompts.jsx'
import { MOBILE } from './lib/mobile.js'
import TabBar from './components/TabBar.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Modals from './components/Modals.jsx'
import Toast from './components/Toast.jsx'
import Login from './views/Login.jsx'
import Home from './views/Home.jsx'
import Plan from './views/Plan.jsx'
import RoutineEdit from './views/RoutineEdit.jsx'
import Workout from './views/Workout.jsx'
import Stats from './views/Stats.jsx'
import History from './views/History.jsx'
import WorkoutView from './views/WorkoutView.jsx'
import Library from './views/Library.jsx'
import Settings from './views/Settings.jsx'
import Admin from './views/Admin.jsx'
import Onboarding from './views/Onboarding.jsx'
import { needsOnboarding } from './lib/profile.js'
import ConnectAI from './views/ConnectAI.jsx'
import Consent from './views/Consent.jsx'

bindUI(useUI)   // lets the shared controls open sheets without importing the store at module scope

function applyPrefs(theme) {
  const de = document.documentElement
  de.dataset.theme = theme === 'light' ? 'light' : 'dark'
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = de.dataset.theme === 'light' ? '#f3f3f7' : '#100e15'
}

// Deeper slides in from the right, back from the left, tabs cross-fade.
const depth = p => /^\/(home|plan|stats|library|workout)$/.test(p) ? 0 : p.split('/').length
function useMove(path) {
  const last = useRef({ path, cls: 'vfade' })
  if (last.current.path !== path) {
    const d = depth(path) - depth(last.current.path)
    last.current = { path, cls: d > 0 ? 'vsub' : d < 0 ? 'vback' : 'vfade' }
  }
  return last.current.cls
}

function Shell() {
  const navigate = useNavigate()
  const loc = useLocation()
  const move = useMove(loc.pathname)
  const { S, user, ready, synced } = useStore()
  const isGuest = useStore(s => s.isGuest())
  const langV = useLang()   // re-renders the whole shell when the language (pack) changes
  useEffect(() => { setNav(navigate) }, [navigate])
  useEffect(() => { applyPrefs(S.theme) }, [S.theme])
  useEffect(() => { setLang(S.lang || 'en') }, [S.lang])
  useEffect(() => { document.documentElement.lang = S.lang || 'en' }, [langV, S.lang])
  // every tab/route change starts at the top of the page
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  // bound to the workout, not to the route — checking Stats mid-session keeps the screen on
  useWakeLock(!!S.active && S.keepAwake !== false)

  const authed = user || isGuest
  const onboard = needsOnboarding({ user, synced, S })
  const settled = authed && !onboard && !MOBILE
  useEffect(() => { if (settled) return launchPrompts(user) }, [settled, !!user])
  if (!ready && !authed) return (
    <div id="app">
      <div className="col" role="status" aria-label={t('Loading…')}>
        <div className="sk" style={{ width: 190, height: 48 }} />
        <div className="sk" style={{ height: 88 }} />
        <div className="sk" style={{ height: 272 }} />
        <div className="tiles"><div className="sk" style={{ height: 190 }} /><div className="sk" style={{ height: 190 }} /></div>
      </div>
    </div>
  )

  return (
    <>
      {/* keyed on the route: a view that throws is contained, and switching tabs
          re-mounts the boundary, so the tab bar is always a way out */}
      <div id="app" className={move} key={loc.pathname}>
        <ErrorBoundary>
          {!authed ? <Login /> : onboard ? <Onboarding /> : (
            <Routes>
              <Route path="/home" element={<Home />} />
              <Route path="/plan" element={<Plan />} />
              <Route path="/plan/r/:id" element={<RoutineEdit />} />
              <Route path="/workout" element={<Workout />} />
              <Route path="/stats" element={<Stats />} />
              <Route path="/history" element={<History />} />
              <Route path="/history/:id" element={<WorkoutView />} />
              <Route path="/library" element={<Library />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/connect-ai" element={<ConnectAI />} />
              <Route path="/admin" element={user?.admin ? <Admin /> : <Navigate to="/home" replace />} />
              <Route path="*" element={<Navigate to="/home" replace />} />
            </Routes>
          )}
        </ErrorBoundary>
      </div>
      {!onboard && <TabBar />}
      <Modals />
      <Toast />
    </>
  )
}

// The OAuth consent page is a real path (/oauth/consent, see vercel.json), not a hash route: it
// renders on its own, without the tab bar or onboarding, and still gets theme, language and sheets.
export const CONSENT = location.pathname === '/oauth/consent'
function ConsentShell() {
  const S = useStore(s => s.S)
  useLang()
  useEffect(() => { applyPrefs(S.theme) }, [S.theme])
  useEffect(() => { setLang(S.lang || 'en') }, [S.lang])
  return <><ErrorBoundary><Consent /></ErrorBoundary><Modals /><Toast /></>
}

export default function App() {
  const boot = useStore(s => s.boot)
  useEffect(() => { boot() }, [boot])
  return CONSENT ? <ConsentShell /> : <HashRouter><Shell /></HashRouter>
}
