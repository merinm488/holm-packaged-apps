import React from 'react'
import Button from 'upstream/components/Button'
import { useSession } from './account'
import { request } from './requests.mjs'

function Avatar({ member }) {
  const [failed, setFailed] = React.useState(false)
  // Never load an identity provider's avatar from its servers.
  let picture
  if (member?.picture) {
    try {
      const url = new URL(member.picture, location.origin)
      if (url.origin === location.origin && /^https?:$/.test(url.protocol)) picture = url.href
    } catch { /* Use initials. */ }
  }
  if (picture && !failed) return <img className="holm-avatar" src={picture} onError={() => setFailed(true)} alt="" />
  if (!member) return <img className="holm-avatar" src="/static/svg/person.svg" alt="" />
  return <span className="holm-avatar holm-initial" aria-hidden="true">{Array.from(member.displayName)[0]?.toUpperCase()}</span>
}

function ProfileButton({ member, ...props }) {
  return <Button {...props} center border large padding="0 16px" color="white" className="holm-account-button">
    <Avatar member={member} />
    <span className="holm-account-label">{member ? member.displayName : 'Sign in/up'}</span>
  </Button>
}

export default function LoginButton() {
  const { session, error } = useSession()
  const [busy, setBusy] = React.useState(false)
  const [signoutError, setSignoutError] = React.useState('')
  if (error) return <span role="status">Sign-in unavailable. Reload to try again.</span>
  if (!session) return null
  const { member, loginURL, logoutURL, accountURL } = session
  if (!member) return <ProfileButton Component="a" href={loginURL} />

  async function signOut() {
    setBusy(true)
    setSignoutError('')
    try {
      await request(logoutURL, { method: 'POST', redirect: 'manual', empty: true })
      location.replace('/')
    } catch {
      setSignoutError('Unable to sign out. Try again.')
      setBusy(false)
    }
  }

  return <details className="holm-account">
    <ProfileButton Component="summary" member={member} />
    <div className="holm-account-menu">
      <a href="/?view=snippets">Snippets</a>
      <a href={accountURL}>Account</a>
      <button type="button" onClick={signOut} disabled={busy}>Sign out</button>
      {signoutError && <p role="alert">{signoutError}</p>}
    </div>
  </details>
}
