import {
  ValidationError,
  etag,
  MAX_WORKSPACE_BYTES,
} from './workspace.js'
import { readWorkspace, commitWorkspace } from './storage.js'

export {
  listNotes, getNote, getScratchpad, createNote, updateNote, trashNote, restoreNote,
  deleteNote, emptyTrash, listCategories, createCategory, renameCategory, deleteCategory,
} from './operations.js'

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  })
const error = (status, code, message) => json({ code, message }, status)

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/') && url.pathname !== '/api')
      return env.holm.web.fetch(request)
    const methods = url.pathname === '/api/me' ? ['GET'] : url.pathname === '/api/sync' ? ['GET', 'POST'] : null
    if (!methods) return error(404, 'NOT_FOUND', 'Unknown API route.')
    if (!methods.includes(request.method))
      return json({ message: 'Method not allowed.' }, 405, { Allow: methods.join(', ') })
    const auth = env.holm.auth
    const member = auth.getMember()
    const loginURL = auth.getLoginURL('/app')
    if (!member) return json({ code: 'UNAUTHENTICATED', message: 'Please sign in.', loginURL }, 401)
    if (url.pathname === '/api/me')
      return json({
        member: { id: member.id, name: member.name || 'Member', picture: member.picture || '' },
        loginURL,
        logoutURL: auth.getLogoutURL(),
        accountURL: auth.getAccountURL('/app'),
        limits: { workspaceBytes: MAX_WORKSPACE_BYTES },
      })
    const ds = env.holm.app.member.ds
    if (request.method === 'GET') {
      const workspace = readWorkspace(ds)
      return json({ ...workspace, memberId: member.id }, 200, { ETag: etag(workspace.revision) })
    }
    if (
      request.headers.get('origin') !== url.origin ||
      request.headers.get('sec-fetch-site') === 'cross-site'
    )
      return error(403, 'ORIGIN_REJECTED', 'Only same-origin saves are allowed.')
    if (request.headers.get('x-workspace-member') !== member.id)
      return error(
        409,
        'ACCOUNT_CHANGED',
        'Your account changed. Export unsaved work, then reload.'
      )
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || ''))
      return error(415, 'JSON_REQUIRED', 'Send application/json.')
    const match = /^"workspace-(0|[1-9][0-9]*)"$/.exec(request.headers.get('if-match') || '')
    if (!match || !Number.isSafeInteger(Number(match[1])))
      return error(428, 'REVISION_REQUIRED', 'Load the workspace before saving.')
    const declaredLength = Number(request.headers.get('content-length'))
    if (declaredLength > MAX_WORKSPACE_BYTES)
      return error(
        413,
        'WORKSPACE_TOO_LARGE',
        'Workspace exceeds 512 KiB. Export and reduce its size.'
      )
    const raw = await request.text()
    if (new TextEncoder().encode(raw).length > MAX_WORKSPACE_BYTES)
      return error(
        413,
        'WORKSPACE_TOO_LARGE',
        'Workspace exceeds 512 KiB. Export and reduce its size.'
      )
    let input
    try {
      input = JSON.parse(raw)
    } catch {
      return error(400, 'INVALID_JSON', 'Invalid JSON.')
    }
    let result
    try {
      result = commitWorkspace(ds, Number(match[1]), () => ({ workspace: input }))
    } catch (failure) {
      if (failure instanceof ValidationError)
        return error(422, 'INVALID_WORKSPACE', failure.message)
      throw failure
    }
    if (result.conflict)
      return error(
        409,
        'REVISION_CONFLICT',
        'Another tab or device saved newer changes. Export your unsaved work, then reload.'
      )
    return json({ message: 'Saved', revision: result.revision, savedAt: result.savedAt }, 200, {
      ETag: etag(result.revision),
    })
  },
}
