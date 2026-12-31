import { commitWorkspace, readWorkspace } from './storage.js'
import { ValidationError } from './workspace.js'

class ActionError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}
const fail = (code, message) => { throw new ActionError(code, message) }
const error = (code, message, details = {}) => ({ ok: false, error: { code, message, ...details } })
const success = (revision, value) => ({ ok: true, revision, ...value })

function run(env, ctx, action) {
  // Access is to the signed-in person's storage only, never to an input-supplied account.
  if (!ctx.subject.member?.id) return error('UNAUTHENTICATED', 'Sign in to TakeNote.')
  try {
    return action(env.holm.app.member.ds)
  } catch (failure) {
    if (failure instanceof ActionError) return error(failure.code, failure.message)
    if (failure instanceof ValidationError) return error('INVALID_WORKSPACE', failure.message)
    throw failure
  }
}

const query = (env, ctx, action) => run(env, ctx, (ds) => {
  const workspace = readWorkspace(ds)
  return success(workspace.revision, action(workspace))
})
const mutate = ({ expectedRevision }, env, ctx, action) => run(env, ctx, (ds) => {
  const result = commitWorkspace(ds, expectedRevision, ({ notes, categories }) => {
    const workspace = { notes, categories }
    return { workspace, value: action(workspace) }
  })
  if (result.conflict) return error('REVISION_CONFLICT', 'The workspace changed. Read it again before retrying.', { currentRevision: result.revision })
  return success(result.revision, result.value)
})

const findNote = (workspace, id) => workspace.notes.find((note) => note.id === id) ??
  fail('NOTE_NOT_FOUND', 'No note with that ID in this workspace.')
const findCategory = (workspace, id) => workspace.categories.find((category) => category.id === id) ??
  fail('CATEGORY_NOT_FOUND', 'No category with that ID in this workspace.')
const noteSummary = ({ text, ...note }) => ({
  ...note,
  title: text.trim().match(/[^#]{1,45}/)?.[0].trim().split(/\r?\n/)[0] || 'New Note',
})
const categorySummary = ({ id, name }) => ({ id, name })
const timestamp = () => new Date().toISOString()

export function listNotes({ search, categoryId, favorite, folder = 'active', offset = 0, limit = 25 }, env, ctx) {
  return query(env, ctx, (workspace) => {
    if (categoryId) findCategory(workspace, categoryId)
    const needle = search?.trim().toLowerCase()
    const matching = workspace.notes.filter((note) => {
      if (folder === 'active' && (note.scratchpad || note.trash)) return false
      if (folder === 'trash' && (!note.trash || note.scratchpad)) return false
      if (categoryId !== undefined && note.category !== categoryId) return false
      if (favorite !== undefined && note.favorite !== favorite) return false
      return !needle || note.text.toLowerCase().includes(needle)
    }).sort((a, b) => Date.parse(b.lastUpdated) - Date.parse(a.lastUpdated) || a.id.localeCompare(b.id))
    return {
      notes: matching.slice(offset, offset + limit).map(noteSummary),
      total: matching.length,
      nextOffset: offset + limit < matching.length ? offset + limit : null,
    }
  })
}

export function getNote({ id }, env, ctx) {
  return query(env, ctx, (workspace) => {
    const note = findNote(workspace, id)
    return { note: { ...noteSummary(note), text: note.text } }
  })
}

export function getScratchpad(input, env, ctx) {
  return query(env, ctx, ({ notes }) => {
    const note = notes.find((item) => item.scratchpad)
    if (!note) fail('NOTE_NOT_FOUND', 'This workspace has no scratchpad.')
    return { note: { ...noteSummary(note), text: note.text } }
  })
}

export function createNote(input, env, ctx) {
  return mutate(input, env, ctx, (workspace) => {
    const { text, categoryId = '', favorite = false } = input
    if (categoryId) findCategory(workspace, categoryId)
    const now = timestamp()
    const note = {
      id: crypto.randomUUID(), text, created: now, lastUpdated: now,
      category: categoryId, favorite, scratchpad: false, trash: false,
    }
    workspace.notes.push(note)
    return { note: noteSummary(note) }
  })
}

export function updateNote(input, env, ctx) {
  return mutate(input, env, ctx, (workspace) => {
    const { id, text, textMode, categoryId, favorite } = input
    const note = findNote(workspace, id)
    if (note.trash) fail('NOTE_IN_TRASH', 'Restore the note before editing it.')
    if (note.scratchpad && (categoryId !== undefined || favorite !== undefined))
      fail('SCRATCHPAD_PROTECTED', 'Only the scratchpad text can be edited.')
    if (text === undefined && (textMode !== undefined || (categoryId === undefined && favorite === undefined)))
      fail('INVALID_UPDATE', 'Provide text, a category, or a favorite setting. Text mode requires text.')
    if (categoryId) findCategory(workspace, categoryId)
    if (text !== undefined) {
      const nextText = textMode === 'append' ? note.text + text : text
      if (!note.scratchpad && nextText === '') fail('INVALID_UPDATE', 'An ordinary note cannot be empty. Move it to Trash instead.')
      note.text = nextText
    }
    if (categoryId !== undefined) note.category = categoryId
    if (favorite !== undefined) note.favorite = favorite
    note.lastUpdated = timestamp()
    return { note: noteSummary(note) }
  })
}

function setTrash(input, env, ctx, trash) {
  return mutate(input, env, ctx, (workspace) => {
    const note = findNote(workspace, input.id)
    if (note.scratchpad) fail('SCRATCHPAD_PROTECTED', 'The scratchpad cannot be moved to or from Trash.')
    note.trash = trash
    note.lastUpdated = timestamp()
    return { note: noteSummary(note) }
  })
}

export const trashNote = (input, env, ctx) => setTrash(input, env, ctx, true)
export const restoreNote = (input, env, ctx) => setTrash(input, env, ctx, false)

export function deleteNote(input, env, ctx) {
  return mutate(input, env, ctx, (workspace) => {
    const note = findNote(workspace, input.id)
    if (!note.trash || note.scratchpad) fail('NOT_DELETABLE', 'Only ordinary notes in Trash can be permanently deleted.')
    workspace.notes = workspace.notes.filter(({ id }) => id !== note.id)
    return { deletedId: note.id }
  })
}

export function emptyTrash(input, env, ctx) {
  return mutate(input, env, ctx, (workspace) => {
    const before = workspace.notes.length
    workspace.notes = workspace.notes.filter((note) => !note.trash || note.scratchpad)
    return { deletedCount: before - workspace.notes.length }
  })
}

export function listCategories(input, env, ctx) {
  return query(env, ctx, ({ categories }) => ({ categories: categories.map(categorySummary) }))
}

export function createCategory(input, env, ctx) {
  return mutate(input, env, ctx, (workspace) => {
    const category = { id: crypto.randomUUID(), name: input.name.trim() }
    workspace.categories.push(category)
    return { category }
  })
}

export function renameCategory(input, env, ctx) {
  return mutate(input, env, ctx, (workspace) => {
    const category = findCategory(workspace, input.id)
    category.name = input.name.trim()
    return { category: categorySummary(category) }
  })
}

export function deleteCategory(input, env, ctx) {
  return mutate(input, env, ctx, (workspace) => {
    const category = findCategory(workspace, input.id)
    workspace.categories = workspace.categories.filter(({ id }) => id !== category.id)
    let uncategorizedCount = 0
    for (const note of workspace.notes) {
      if (note.category !== category.id) continue
      note.category = ''
      uncategorizedCount++
    }
    return { deletedId: category.id, uncategorizedCount }
  })
}
