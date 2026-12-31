import React from 'react'
import ReactDOM from 'react-dom'
import Page from 'upstream/components/Page'
import Editor from 'upstream/components/Editor'
import ApiContext from 'upstream/components/ApiContext'
import Toasts from 'upstream/components/Toasts'
import { DEFAULT_CODE, THEMES } from 'upstream/lib/constants'
import { clearSettings, getThemes, saveSettings, saveThemes } from 'upstream/lib/util'
import { useSession } from './account'
import { snippetAPI, snippetHref } from './requests.mjs'

const params = new URLSearchParams(location.search)
const snippetId = params.get('snippet')
const library = params.get('view') === 'snippets'

// Recheck the session on back/forward cache restores after leaving a private view.
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload()
})

function EditorView({ initial, member }) {
  const [snippet, setSnippet] = React.useState(initial)
  const [toasts, setToasts] = React.useState([])
  const [themes, setThemes] = React.useState(() => {
    try { return [...(getThemes(localStorage) || []), ...THEMES] }
    catch { return THEMES }
  })
  React.useEffect(() => {
    try { saveThemes(themes.filter(theme => theme.custom)) }
    catch { /* Browser storage can be blocked or full. */ }
  }, [themes])
  const api = React.useMemo(() => ({ snippet: snippetAPI(member?.uid, DEFAULT_CODE) }), [member?.uid])

  return <ApiContext.Provider value={api}>
    <Toasts toasts={toasts} />
    <Editor snippet={snippet} themes={themes} updateThemes={setThemes}
      setSnippet={next => {
        setSnippet(next)
        history.replaceState(null, '', next ? snippetHref(next.id) : '/')
      }}
      setToasts={action => setToasts(current => action.type === 'ADD' ? [...current, action.toast] : action.toasts)}
      onReset={() => { try { clearSettings() } catch {} }}
      onUpdate={state => {
        if (!member && !snippet) {
          // Match Carbon's device-local settings without persisting source or titles.
          const { titleBar, ...settings } = state
          try { saveSettings(settings) } catch {}
        }
      }} />
  </ApiContext.Provider>
}

function Library({ member }) {
  const api = React.useMemo(() => snippetAPI(member.uid), [member.uid])
  const [page, setPage] = React.useState(0)
  const [result, setResult] = React.useState({})
  const [retry, setRetry] = React.useState(0)
  React.useEffect(() => {
    const controller = new AbortController()
    setResult({})
    api.list(page, controller.signal).then(data => setResult({ data })).catch(error => {
      if (!controller.signal.aborted) setResult({ error: error.message })
    })
    return () => controller.abort()
  }, [api, page, retry])

  return <section className="holm-library" aria-labelledby="library-title">
    <h1 id="library-title">Snippets</h1>
    <p>Only your signed-in account can open these snippets.</p>
    <p><a href="/">New snippet</a></p>
    {result.error ? <p role="alert">{result.error} <button onClick={() => setRetry(n => n + 1)}>Retry</button></p> :
      !result.data ? <p role="status">Loading snippets…</p> :
      result.data.length ? <ul>{result.data.map(item => <li key={item.id}>
        <a href={snippetHref(item.id)}>{item.name || 'Untitled snippet'}</a>
      </li>)}</ul> : <p>No snippets on this page.</p>}
    <div className="holm-pagination">
      <button type="button" disabled={!page} onClick={() => setPage(n => n - 1)}>Previous</button>
      <button type="button" disabled={!result.data?.length || result.data.length < 10} onClick={() => setPage(n => n + 1)}>Next</button>
    </div>
  </section>
}

function PrivateView() {
  const { session, error } = useSession()
  const member = session?.member
  const [result, setResult] = React.useState({})
  React.useEffect(() => {
    if (library || !member) return
    const controller = new AbortController()
    snippetAPI(member.uid).get(snippetId, controller.signal).then(data => setResult({ data })).catch(error => {
      if (!controller.signal.aborted) setResult({ error: error.message })
    })
    return () => controller.abort()
  }, [member])
  if (error) return <p role="status">Unable to check your session. Reload to try again.</p>
  if (!session) return <p role="status">Checking your session…</p>
  if (!member) return <p><a href={session.loginURL}>Sign in to open {library ? 'your snippets' : 'this snippet'}.</a></p>
  if (library) return <Library member={member} />
  if (result.error) return <p role="status">{result.error}</p>
  if (!result.data) return <p role="status">Loading snippet…</p>
  return <EditorView initial={result.data} member={member} />
}

function NewEditor() {
  const { session } = useSession()
  return <EditorView member={session?.member} />
}

ReactDOM.render(<Page flex enableHeroText={!library}>
  {library || snippetId ? <PrivateView /> : <NewEditor />}
</Page>, document.getElementById('root'))
