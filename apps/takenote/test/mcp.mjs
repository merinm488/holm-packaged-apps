import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { at, visitor, people, ok, finish } from '../../../scripts/browser.mjs'

const app = 'takenote'
const appURL = (path) => at(app, path)
const origin = new URL(appURL('/')).origin
const endpoint = appURL('/_holm/mcp')
const redirect = 'http://127.0.0.1:8494/callback'
const [, , member] = people(app) // The browser suite signs out the other two fixtures.
const testUser = 'takenote-mcp-reader@test.local'
const node = (...args) => execFileSync('bash', ['scripts/node.sh', 'cli', 'test', ...args], {
  cwd: new URL('../../../', import.meta.url), encoding: 'utf8',
}).trim()
node('create-user', '--email', testUser, '--name', 'TakeNote MCP Reader', '--role', 'user')
const other = { session: node('create-session', '--address', testUser, '--host', new URL(origin).hostname) }

async function register() {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(appURL('/_holm/oauth/register'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'TakeNote MCP integration test', redirect_uris: [redirect],
        token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      }),
    })
    const registration = await response.json()
    if (response.status === 429 && attempt < 2) {
      const seconds = Math.min(Number(response.headers.get('Retry-After')) || 30, 60)
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000))
      continue
    }
    assert.equal(response.status, 201, JSON.stringify(registration))
    return registration.client_id
  }
}

async function connect(client_id, person, selectedScopes) {
  const page = await visitor(app, person.session)
  const verifier = randomBytes(32).toString('base64url')
  const state = randomUUID()
  const params = new URLSearchParams({
    client_id, redirect_uri: redirect, response_type: 'code', resource: endpoint, state,
    code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    scope: 'read change risky',
  })
  await page.goto(appURL('/_holm/oauth/authorize?' + params))
  assert.equal(new URL(page.url()).pathname, '/_holm/connect')
  await page.getByRole('button', { name: 'Allow' }).waitFor()
  const form = new URLSearchParams({
    action: 'allow',
    handle: await page.locator('[name="handle"]').inputValue(),
    csrf: await page.locator('[name="csrf"]').inputValue(),
  })
  for (const scope of selectedScopes) form.append('scope', scope)
  const approval = await page.request.post(appURL('/_holm/connect'), {
    headers: { Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded' },
    data: form.toString(), maxRedirects: 0,
  })
  assert.equal(approval.status(), 303)
  const callback = new URL(approval.headers().location)
  assert.equal(callback.searchParams.get('state'), state)
  const code = callback.searchParams.get('code')
  assert.ok(code)
  const exchange = await page.request.post(appURL('/_holm/oauth/token'), {
    form: { grant_type: 'authorization_code', client_id, redirect_uri: redirect, code, code_verifier: verifier, resource: endpoint },
  })
  assert.equal(exchange.status(), 200)
  const { access_token } = await exchange.json()
  assert.ok(access_token)
  return { page, token: access_token }
}

let requestId = 0
function rpc(method, params = {}, token) {
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++requestId, method, params }),
  })
}
const call = async (token, name, args = {}) => {
  const response = await rpc('tools/call', { name, arguments: args }, token)
  const payload = await response.json()
  assert.ok(payload.result, JSON.stringify(payload))
  return payload.result
}
const value = (result) => {
  assert.equal(result.structuredContent?.value?.ok, true, JSON.stringify(result.structuredContent))
  return result.structuredContent.value
}

const anonymous = await rpc('tools/list')
ok(anonymous.status === 401, 'MCP has no anonymous TakeNote tools')
const clientId = await register()
const [{ page, token }, { token: readOnly }] = await Promise.all([
  connect(clientId, member, ['read', 'change', 'risky']), connect(clientId, other, ['read']),
])
const listTools = async (bearer) => (await (await rpc('tools/list', {}, bearer)).json()).result.tools
const tools = await listTools(token)
assert.deepEqual(tools.map(({ name }) => name).sort(), [
  'categories_create', 'categories_delete', 'categories_list', 'categories_rename', 'notes_create',
  'notes_delete', 'notes_get', 'notes_list', 'notes_restore', 'notes_trash', 'notes_update',
  'scratchpad_get', 'trash_empty',
])
ok(tools.find(({ name }) => name === 'notes_delete').inputSchema.properties.idempotency_key, 'Holm exposes all 13 tools and adds the retry key to writes')
assert.deepEqual((await listTools(readOnly)).map(({ name }) => name).sort(), ['categories_list', 'notes_get', 'notes_list', 'scratchpad_get'])
const denied = await rpc('tools/call', { name: 'notes_create', arguments: { text: 'not allowed', expectedRevision: 0 } }, readOnly)
const refusal = await denied.json()
ok(denied.status >= 400 || refusal.error || refusal.result?.isError, 'a read-only grant cannot call write tools')

const read = async (name, args) => value(await call(token, name, args))
let revision = (await read('notes_list')).revision
const write = async (name, args = {}) => {
  const result = value(await call(token, name, { ...args, expectedRevision: revision, idempotency_key: randomUUID() }))
  assert.equal(result.revision, revision + 1)
  revision = result.revision
  return result
}
const createdCategory = (await write('categories_create', { name: 'MCP projects ' + randomUUID() })).category
const categoryId = createdCategory.id
const renamed = (await write('categories_rename', { id: categoryId, name: 'Travel' })).category
assert.equal(renamed.name, 'Travel')
assert.ok((await read('categories_list')).categories.some(({ id }) => id === categoryId))
const text = '# Trip checklist\n\nPack a map.'
const createArgs = { text, categoryId, expectedRevision: revision, idempotency_key: randomUUID() }
const created = value(await call(token, 'notes_create', createArgs))
revision = created.revision
assert.deepEqual(value(await call(token, 'notes_create', createArgs)), created)
const id = created.note.id
ok((await read('notes_get', { id })).note.text === text, 'create retries replay, and get returns the note Markdown')
assert.equal((await call(readOnly, 'notes_get', { id })).structuredContent.value.error.code, 'NOTE_NOT_FOUND')
ok(!(value(await call(readOnly, 'notes_list', { search: 'Pack a map.' }))).notes.some((note) => note.id === id), 'connected accounts cannot read each other’s notes')

const edit = await write('notes_update', { id, text: '\nBring water.', textMode: 'append', favorite: true })
assert.equal(edit.note.favorite, true)
const search = await read('notes_list', { search: 'BRING WATER', favorite: true, categoryId, limit: 1 })
assert.equal(search.notes[0].id, id)
assert.equal(search.notes[0].text, undefined)
assert.equal(search.total, 1)
const stale = await call(token, 'notes_update', { id, text: 'old text', expectedRevision: revision - 1, idempotency_key: randomUUID() })
assert.equal(stale.structuredContent.value.error.code, 'REVISION_CONFLICT')
assert.equal(stale.structuredContent.value.error.currentRevision, revision)
const noKey = await call(token, 'notes_update', { id, text: 'missing key', expectedRevision: revision })
assert.equal(noKey.structuredContent.error.code, 'IDEMPOTENCY_REQUIRED')

const sync = appURL('/api/sync')
let response = await page.request.get(sync)
const workspace = await response.json()
const expectedText = text + '\nBring water.'
assert.equal(workspace.notes.find((note) => note.id === id).text, expectedText)
const saveHeaders = { 'If-Match': response.headers().etag, 'X-Workspace-Member': workspace.memberId, Origin: origin }
const snapshot = { notes: workspace.notes, categories: workspace.categories }
const scratchpad = (await read('scratchpad_get')).note
await write('notes_update', { id: scratchpad.id, text: 'Scratchpad from MCP' })
assert.equal((await read('scratchpad_get')).note.text, 'Scratchpad from MCP')
response = await page.request.post(sync, { headers: saveHeaders, data: snapshot })
ok(response.status() === 409, 'agent writes share browser storage and invalidate a stale browser save')
response = await page.request.get(sync)
const current = await response.json()
response = await page.request.post(sync, {
  headers: { ...saveHeaders, 'If-Match': response.headers().etag },
  data: { categories: current.categories, notes: current.notes.map((note) => note.id === id ? { ...note, text: 'Updated in browser' } : note) },
})
assert.equal(response.status(), 200)
assert.equal((await call(token, 'notes_update', { id, text: 'stale tool', expectedRevision: revision, idempotency_key: randomUUID() })).structuredContent.value.error.code, 'REVISION_CONFLICT')
const afterBrowser = await read('notes_get', { id })
assert.equal(afterBrowser.note.text, 'Updated in browser')
revision = afterBrowser.revision

const blocked = await call(token, 'notes_delete', { id, expectedRevision: revision, idempotency_key: randomUUID() })
assert.equal(blocked.structuredContent.value.error.code, 'NOT_DELETABLE')
const protectedNote = await call(token, 'notes_trash', { id: scratchpad.id, expectedRevision: revision, idempotency_key: randomUUID() })
assert.equal(protectedNote.structuredContent.value.error.code, 'SCRATCHPAD_PROTECTED')
const invalidSize = await call(token, 'notes_update', { id, text: 'é'.repeat(65537), expectedRevision: revision, idempotency_key: randomUUID() })
assert.equal(invalidSize.structuredContent.value.error.code, 'INVALID_WORKSPACE')
assert.equal((await read('notes_get', { id })).revision, revision)
await write('notes_trash', { id })
assert.ok((await read('notes_list', { folder: 'trash' })).notes.some((note) => note.id === id))
assert.ok(!(await read('notes_list')).notes.some((note) => note.id === id))
await write('notes_restore', { id })
assert.equal((await read('notes_get', { id })).note.trash, false)
await write('notes_trash', { id })
const removedCategory = await write('categories_delete', { id: categoryId })
assert.equal(removedCategory.uncategorizedCount, 1)
assert.equal((await read('notes_get', { id })).note.category, '')
await write('notes_delete', { id })
assert.equal((await call(token, 'notes_get', { id })).structuredContent.value.error.code, 'NOTE_NOT_FOUND')
const another = (await write('notes_create', { text: 'Temporary note' })).note.id
await write('notes_trash', { id: another })
assert.ok((await write('trash_empty')).deletedCount >= 1)
assert.equal((await read('notes_list', { folder: 'trash' })).total, 0)
assert.equal((await read('scratchpad_get')).note.id, scratchpad.id)
ok(true, 'search, editing, limits, scratchpad, categories, and Trash work through MCP')
await finish()
