import { initialWorkspace, validateWorkspace } from './workspace.js'

const collection = 'workspace'
const key = { key: 'default' }
const savedTimestamp = (row) => {
  if (typeof row.savedAt === 'string' && Number.isFinite(Date.parse(row.savedAt)))
    return row.savedAt
  const date = new Date(row._updatedAt)
  return typeof row._updatedAt === 'number' && Number.isFinite(date.getTime())
    ? date.toISOString()
    : null
}
const view = (row) => row
  ? { notes: row.notes, categories: row.categories, revision: row.revision, savedAt: savedTimestamp(row) }
  : { ...initialWorkspace(), savedAt: null }

export const readWorkspace = (ds) => view(ds.findOne(collection, key))

// Browser autosave and agent actions use the same compare-and-swap transaction.
export function commitWorkspace(ds, expectedRevision, change) {
  return ds.transaction((tx) => {
    const current = tx.findOne(collection, key)
    const revision = current?.revision ?? 0
    if (revision !== expectedRevision) return { conflict: true, revision }
    const { workspace, value } = change(view(current))
    const normalized = validateWorkspace(workspace)
    const record = {
      key: 'default',
      schemaVersion: 1,
      revision: revision + 1,
      savedAt: new Date().toISOString(),
      ...normalized,
    }
    if (current) tx.update(collection, { id: current.id }, { $set: record })
    else tx.insert(collection, record)
    return { revision: record.revision, savedAt: record.savedAt, value }
  })
}
