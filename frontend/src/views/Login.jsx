import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { webauthnOK, passkeyLogin, passkeyRegister, api, BIO } from '../lib/api.js'
import { SUPABASE, signIn as pwSignIn, signUp, resetPassword } from '../lib/supabaseSync.js'
import { normCode, fmtCode, authError } from '../lib/codes.js'
import { hasData } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { DEMO, REPO } from '../lib/demo.js'
import { useState, useRef, useEffect } from 'react'
import Buddy from '../components/Buddy.jsx'
import { Button } from '../components/ui.jsx'

function RegisterSheet({ close }) {
  const { setUser, pushState, pullState } = useStore()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [inviteOnly, setInviteOnly] = useState(false)
  const ref = useRef(null)
  useEffect(() => { setTimeout(() => ref.current?.focus(), 250) }, [])
  useEffect(() => { api('/api/config').then(c => setInviteOnly(!!c.invite_only)).catch(() => {}) }, [])
  const go = async () => {
    const n = name.trim()
    if (!n) { useUI.getState().toast(t('Enter a name')); return }
    if (inviteOnly && !code.trim()) { useUI.getState().toast(t('An invite code is required')); return }
    try {
      const u = await passkeyRegister(n, code.trim())
      setUser(u); close()
      if (hasData(useStore.getState().S)) { await pushState(); useUI.getState().toast(t('Profile created — data from this device moved into it')) }
      else { await pullState(); useUI.getState().toast(t('Welcome, {0}', u.name)) }
    } catch (e) { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') useUI.getState().toast(e.message || t('Registration failed')) }
  }
  return <>
    <h3>{t('Create your profile')}</h3>
    <p className="muted shead">{t('Pick a name, then confirm with {0}. The passkey is saved in your device — no password needed.', BIO)}</p>
    <div className="fields"><input ref={ref} className="input" placeholder={t('Your name')} maxLength={40} value={name} onChange={e => setName(e.target.value)} />
    {inviteOnly && <input className="input" placeholder={t('Invite code')} maxLength={40} value={code}
      onChange={e => setCode(e.target.value.toUpperCase())} style={{ letterSpacing: '.14em', textAlign: 'center' }} />}</div>
    <Button variant="primary" onClick={go}>{t('Create passkey')}</Button>
  </>
}

// Supabase build: email + password, in three modes that swap in place: sign in, join with an
// invite code (the person picks their own email and password), and reset with a code the admin
// made. Errors go to a toast and the sheet keeps its inputs.
const CODE_INPUT = { autoComplete: 'one-time-code', autoCapitalize: 'characters', autoCorrect: 'off', spellCheck: false, maxLength: 14,
  style: { letterSpacing: '.14em', fontWeight: 600, textAlign: 'center' } }
export function EmailSignInSheet({ close, start = 'in' }) {
  const { setUser, pullState } = useStore()
  const [mode, setMode] = useState(start)   // 'in' | 'join' | 'reset'
  const [email, setEmail] = useState(() => localStorage.getItem('gym_email') || '')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const ref = useRef(null)
  useEffect(() => { setTimeout(() => ref.current?.focus(), 250) }, [mode])
  const toast = m => useUI.getState().toast(m)
  const fresh = mode !== 'in'   // choosing a new password
  const go = async () => {
    const m = email.trim().toLowerCase()
    if (fresh && normCode(code).length !== 12) { toast(t('That code is wrong, expired or already used.')); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) { toast(t('Enter a valid email address.')); return }
    if (pw.length < (fresh ? 10 : 1)) { toast(fresh ? t('Use at least 10 characters.') : t('Enter your password.')); return }
    if (mode === 'join' && pw !== pw2) { toast(t('The passwords don’t match.')); return }
    setBusy(true)
    try {
      const c = normCode(code)
      const u = mode === 'join' ? await signUp(m, pw, c) : mode === 'reset' ? await resetPassword(m, c, pw) : await pwSignIn(m, pw)
      localStorage.setItem('gym_email', m)
      const lost = setUser(u); close()
      toast(lost ? t('Unsynced changes from the previous account were removed from this phone.')
        : mode === 'join' ? t('Welcome to openGym!') : t('Signed in — syncing your workouts.'))
      await pullState()
    } catch (e) {
      setBusy(false)
      toast(authError(e, mode))
    }
  }
  const enter = e => e.key === 'Enter' && go()
  const codeField = <input ref={mode === 'join' ? ref : null} className="input" {...CODE_INPUT} placeholder={mode === 'join' ? t('Invite code') : t('Reset code')}
    value={code} onChange={e => setCode(fmtCode(e.target.value))} onKeyDown={enter} />
  return <>
    <h3>{mode === 'join' ? t('Join openGym') : mode === 'reset' ? t('Reset your password') : t('Sign in')}</h3>
    {mode !== 'in' && <p className="muted shead">
      {mode === 'join' ? t('Enter the code Shoham sent you, then choose your email and a password.') : t('Ask Shoham for a reset code. It works once, for one hour.')}
    </p>}
    <div className="fields">
    {mode === 'join' && codeField}
    <input ref={mode === 'join' ? null : ref} className="input" type="email" inputMode="email" autoComplete="username" autoCapitalize="none"
      placeholder={t('Email address')} value={email} onChange={e => setEmail(e.target.value)} onKeyDown={enter} />
    {mode === 'reset' && codeField}
    <input className="input" type="password" autoComplete={fresh ? 'new-password' : 'current-password'}
      placeholder={fresh ? t('New password, at least 10 characters') : t('Password')} value={pw} onChange={e => setPw(e.target.value)} onKeyDown={enter} />
    {mode === 'join' && <input className="input" type="password" autoComplete="new-password" placeholder={t('Repeat password')}
        value={pw2} onChange={e => setPw2(e.target.value)} onKeyDown={enter} />}
    </div>
    <Button variant="primary" onClick={go} disabled={busy}>
      {mode === 'join' ? (busy ? t('Creating…') : t('Create account')) : busy ? t('Checking…') : mode === 'reset' ? t('Set password and sign in') : t('Sign in')}
    </Button>
    <Button variant="ghost" onClick={() => setMode(mode === 'in' ? 'reset' : 'in')} disabled={busy}>
      {mode === 'in' ? t('Forgot password?') : mode === 'join' ? t('I already have an account') : t('I already have a password')}
    </Button>
  </>
}

export default function Login() {
  const { setUser, pullState, setGuest, canGuest } = useStore()
  const guest = canGuest()   // false while the phone holds a signed-out account's data
  const signIn = async () => {
    try { const u = await passkeyLogin(); setUser(u); await pullState(); useUI.getState().toast(t('Welcome back, {0}', u.name)) }
    catch (e) { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') useUI.getState().toast(e.message || t('Sign-in failed')) }
  }
  return <Welcome>
    <div><h1>openGym</h1><p>{DEMO ? t('Live demo — everything stays in this browser.') : t('Your workouts. Your weights. Your profile.')}</p></div>
    <div className="stack">
      {/* Demo build: no backend to sign in against, the only way in is the local guest profile. */}
      {DEMO ? <Button variant="primary" onClick={() => setGuest(true)}>{t('Start the demo')}</Button>
        : SUPABASE ? <>
          <Button variant="primary" onClick={() => useUI.getState().openSheet(close => <EmailSignInSheet close={close} />)}>{t('Sign in')}</Button>
          <Button className="glass" onClick={() => useUI.getState().openSheet(close => <EmailSignInSheet close={close} start="join" />)}>{t('I have an invite code')}</Button>
        </> : webauthnOK() ? <>
          <Button variant="primary" onClick={signIn}>{t('Sign in with passkey')}</Button>
          <Button className="glass" onClick={() => useUI.getState().openSheet(close => <RegisterSheet close={close} />)}>{t('Create new profile')}</Button>
        </> : <p>{t("This browser doesn't support passkeys — you can still use openGym locally on this device.")}</p>}
      {!DEMO && guest && <Button variant="ghost" onClick={() => setGuest(true)}>{t('Continue without account')}</Button>}
      <p className="small" style={{ margin: '4px auto 0' }}>{DEMO ? <a href={REPO} target="_blank" rel="noopener">{t('Self-host it in a minute →')}</a>
        : SUPABASE ? t('openGym is invite-only. Ask Shoham for a code.') : t('Passkeys use {0} — no passwords.', BIO)}</p>
    </div>
  </Welcome>
}

// The coloured full-screen page before you are in: the three characters and a way forward.
export const Welcome = ({ children: [top, foot] }) => <div className="welcome k-pull">
  {top}
  <div className="trio" aria-hidden="true"><Buddy kind="push" /><Buddy kind="legs" /><Buddy kind="pull" /></div>
  {foot}
</div>
