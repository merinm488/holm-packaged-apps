import { createAction } from '@reduxjs/toolkit'
import upstream, { syncSuccess } from '../src/client/slices/sync'

export * from '../src/client/slices/sync'
export const saveStarted = createAction('holm/saveStarted')

export default function syncReducer(state, action) {
  const next = upstream(state, action)
  if (saveStarted.match(action)) return { ...next, syncing: true }
  if (syncSuccess.match(action) && next.error) return { ...next, error: '' }
  return next
}
