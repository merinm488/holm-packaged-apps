import React from 'react'
import { useSelector } from 'react-redux'
import { getCategories, getNotes, getSync } from '@/selectors'
import { downloadNotes } from '@/utils/helpers'
import { LastSyncedNotification as UpstreamStatus } from '../src/client/components/LastSyncedNotification'

export function LastSyncedNotification(props) {
  const { notes, error: loadError } = useSelector(getNotes)
  const { categories } = useSelector(getCategories)
  const { error } = useSelector(getSync)
  return <div className="holm-save-status" aria-live="polite">
    {loadError || error ? <>
      <span role="alert">{loadError || error}</span>
      {!!notes.length && <button type="button" onClick={() => downloadNotes(notes, categories)}>Download notes</button>}
    </> : <UpstreamStatus {...props} />}
  </div>
}
