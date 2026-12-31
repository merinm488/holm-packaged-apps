import React from 'react'
import Toolbar from 'upstream/components/SnippetToolbar'

// Keep Carbon's save button, keyboard shortcut, name field and Delete menu.
export default function SaveToolbar(props) {
  const [error, setError] = React.useState('')
  const guard = action => async () => {
    setError('')
    try { await action() }
    catch (error) { setError(error.message || 'Could not save the snippet.') }
  }
  return <>
    <Toolbar {...props} onCreate={guard(props.onCreate)} onUpdate={guard(props.onUpdate)} onDelete={guard(props.onDelete)} />
    {error && <p className="holm-error" role="alert">{error}</p>}
  </>
}
