import React, { useEffect, useRef } from 'react'
import { User } from 'react-feather'
import { useDispatch, useSelector } from 'react-redux'
import { AppSidebar as UpstreamSidebar } from '../src/client/containers/AppSidebar'
import { getAuth, getSync } from '@/selectors'
import { logout } from '@/slices/auth'
import logo from '@resources/assets/logo-square-color.svg'
import screenshot from '@resources/assets/screenshot-light.png'
import { client } from './transport.mjs'
import './account.css'

export function LandingPage() {
  const { error, isAuthenticated } = useSelector(getAuth)
  return <main className="landing-page holm-landing-page">
    <AccountMenu placement="landing" />
    <section className="content">
      <div className="container-small lead">
        <img src={logo} height="144" width="144" alt="" />
        <h1>TakeNote</h1>
        <p className="subtitle">Write, organize, and preview Markdown notes.</p>
        <p>Your notes are saved to your account on this Holm node.</p>
        <a className="button" href={isAuthenticated ? '/app' : client.loginURL}>Open notes</a>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="container"><img src={screenshot} alt="TakeNote editor" className="screenshot" /></div>
    </section>
    <footer className="footer"><a href="https://github.com/taniarascia/takenote">TakeNote by Tania Rascia and contributors</a></footer>
  </main>
}

function AccountMenu({ placement }: { placement: 'landing' | 'sidebar' }) {
  const { currentUser, isAuthenticated } = useSelector(getAuth)
  const { pendingSync, syncing } = useSelector(getSync)
  const dispatch = useDispatch()
  const menu = useRef<HTMLDetailsElement>(null)
  const trigger = useRef<HTMLElement>(null)
  const canLeave = () => !(pendingSync || syncing) || window.confirm('You have unsaved changes. Leave the editor anyway?')
  const name = currentUser.name || 'Member'
  const picture = isAuthenticated && currentUser.avatar_url

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])

  return <details
    ref={menu}
    className={'holm-account holm-account-' + placement}
    onKeyDown={(event) => {
      if (event.key === 'Escape' && menu.current?.open) {
        menu.current.open = false
        trigger.current?.focus()
      }
    }}
    onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) event.currentTarget.open = false
    }}
  >
    <summary ref={trigger} aria-label="Account menu">
      {picture ? <img src={picture} alt="" width="40" height="40" /> : <User size={20} aria-hidden="true" />}
    </summary>
    <nav className="holm-account-panel" aria-label="Account">
      {isAuthenticated ? <>
        <span className="holm-account-name">{name}</span>
        {placement === 'landing' && <a href="/app">Open notes</a>}
        {currentUser.accountURL && <a href={currentUser.accountURL} onClick={(event) => { if (!canLeave()) event.preventDefault() }}>Account</a>}
        <button type="button" onClick={() => { if (canLeave()) dispatch(logout()) }}>Sign out</button>
      </> : <a href={client.loginURL}>Sign in</a>}
    </nav>
  </details>
}

export function AppSidebar() {
  return <div className="holm-sidebar">
    <UpstreamSidebar />
    <AccountMenu placement="sidebar" />
  </div>
}
