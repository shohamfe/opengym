// The Supabase OAuth 2.1 server sends an AI app's "Connect" here (/oauth/consent?authorization_id=…,
// a real path, so vercel.json rewrites it to the app). It stands outside the router and the normal
// shell: sign in if needed, then show who is asking and Allow / Deny.
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { oauthDetails, oauthDecide, signedInEmail } from '../lib/supabaseSync.js'
import { t } from '../lib/i18n.js'
import { EmailSignInSheet, Welcome } from './Login.jsx'
import { Button } from '../components/ui.jsx'

const hostOf = u => { try { return new URL(u).host } catch { return '' } }

export default function Consent() {
  const { user, ready, signOut } = useStore()
  const id = new URLSearchParams(location.search).get('authorization_id')
  const [d, setD] = useState(null)        // details, 'error', or null while loading
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!user || !id) return
    setD(null)
    oauthDetails(id).then(r => {
      // Already consented earlier: Supabase answers with where to go straight away.
      if (!r?.authorization_id && r?.redirect_url) location.replace(r.redirect_url)
      else setD(r)
    }, () => setD('error'))
  }, [user, id])

  const decide = async approve => {
    setBusy(true)
    try { const r = await oauthDecide(id, approve); location.replace(r.redirect_url) }
    catch { setBusy(false); setD('error') }
  }

  let top, foot
  if (!id || d === 'error') top = <><h1>{t('This sign-in link expired')}</h1><p>{t('Go back to your AI app and try connecting again.')}</p></>
  else if (!ready && !user) top = null
  else if (!user) {
    top = <><h1>{t('Connect an AI app')}</h1><p>{t('Sign in to your openGym account first.')}</p></>
    foot = <Button variant="primary" onClick={() => useUI.getState().openSheet(close => <EmailSignInSheet close={close} />)}>{t('Sign in with email')}</Button>
  }
  else if (!d) top = <p role="status">{t('Loading…')}</p>
  else {
    top = <><h1>{t('{0} wants to use your openGym account', d.client?.name || t('An AI app'))}</h1>
      <div className="can"><b>{t('It will be able to:')}</b>
        <ul><li>{t('see your profile (including pregnancy info), routines and workouts')}</li><li>{t('create, change and delete routines')}</li></ul>
        <span>{t('It can’t change your password or delete your account.')}</span></div></>
    foot = <>
      <Button variant="primary" onClick={() => decide(true)} disabled={busy}>{t('Allow')}</Button>
      <Button className="glass" onClick={() => decide(false)} disabled={busy}>{t('Deny')}</Button>
      <Button variant="ghost" disabled={busy} onClick={() => signOut().catch(() => useUI.getState().toast(t('Couldn’t sync, so you’re still signed in. Nothing was deleted.')))}>{t('Not you? Sign out')}</Button>
      <p className="small" style={{ margin: '0 auto' }}>{t('Signed in as {0}', d.user?.email || signedInEmail() || user.name)}
        {hostOf(d.redirect_uri) && <><br />{t('Returns you to {0}', hostOf(d.redirect_uri))}</>}</p></>
  }
  return <div id="app"><div className="consent"><Welcome><div>{top}</div><div className="stack">{foot}</div></Welcome></div></div>
}
