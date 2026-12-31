const COLLECTION = 'snippets'
const ID = /^[A-Za-z0-9_-]{16,80}$/
const MAX_BYTES = 512 * 1024
const PAGE_SIZE = 10
const json = (data, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
})
class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
const fail = (status, message) => { throw new ApiError(status, message) }
const missing = () => fail(404, 'Snippet not found.')
const length = /^-?\d{1,4}(?:\.\d{1,4})?(?:px|em|rem|%)$/i
const color = /^(?:#[\da-f]{3,8}|(?:rgba?|hsla?)\([\d.,%\s+-]{1,85}\)|transparent)$/i
const token = /^[\w .:+#/-]{1,80}$/
const image = /^data:image\/(?:png|jpeg|gif|webp|avif);base64,[A-Za-z0-9+/]+={0,2}$/i
const font = /^data:(?:font\/(?:woff2?|ttf|otf)|application\/(?:font-woff|x-font-woff|octet-stream));base64,[A-Za-z0-9+/]+={0,2}$/i
const booleanKeys = ['dropShadow', 'windowControls', 'widthAdjustment', 'lineNumbers', 'watermark', 'squaredImage', 'hiddenCharacters']
const lengthKeys = ['paddingVertical', 'paddingHorizontal', 'dropShadowOffsetY', 'dropShadowBlurRadius', 'fontSize', 'lineHeight']
const tokenKeys = ['backgroundMode', 'windowTheme', 'language', 'theme', 'fontFamily', 'exportSize', 'preset']
const numberKeys = ['firstLineNumber', 'width']
const imageKeys = ['backgroundImage', 'backgroundImageSelection']
const highlightKeys = new Set(['background', 'text', 'variable', 'attribute', 'definition', 'keyword', 'operator', 'number', 'string', 'comment', 'meta'])
const object = value => value && typeof value === 'object' && !Array.isArray(value)

// Some editor settings are interpolated into CSS. Reject arbitrary CSS and URLs.
function clean(value) {
  if (!object(value) || typeof value.code !== 'string' || value.code.length > 100_000)
    fail(400, 'A snippet needs code of at most 100,000 characters.')
  const state = { code: value.code }
  for (const key of ['name', 'titleBar']) if (typeof value[key] === 'string') state[key] = value[key].slice(0, 200)
  for (const key of booleanKeys) if (typeof value[key] === 'boolean') state[key] = value[key]
  for (const [keys, pattern] of [[lengthKeys, length], [tokenKeys, token], [imageKeys, image], [['backgroundColor'], color], [['fontUrl'], font]]) {
    for (const key of keys) if (typeof value[key] === 'string' && pattern.test(value[key])) state[key] = value[key]
  }
  for (const key of numberKeys) if (Number.isInteger(value[key]) && value[key] >= 0 && value[key] <= 10000) state[key] = value[key]
  if (state.backgroundMode === 'image' && !state.backgroundImage) state.backgroundMode = 'color'
  if (Array.isArray(value.selectedLines)) state.selectedLines = value.selectedLines.filter(n => Number.isInteger(n) && n >= 0 && n <= 100_000).slice(0, 1000)
  if (object(value.highlights)) state.highlights = Object.fromEntries(Object.entries(value.highlights).filter(([key, style]) =>
    highlightKeys.has(key) && typeof style === 'string' && color.test(style)))
  return state
}

async function read(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') fail(415, 'Expected JSON.')
  if (Number(request.headers.get('content-length')) > MAX_BYTES) fail(413, 'Snippet exceeds 512 KiB.')
  const bytes = await request.arrayBuffer()
  if (bytes.byteLength > MAX_BYTES) fail(413, 'Snippet exceeds 512 KiB.')
  let body
  try { body = JSON.parse(new TextDecoder().decode(bytes)) }
  catch { fail(400, 'Invalid JSON.') }
  return clean(body)
}

const view = (row, member) => ({ ...row.state, id: row.id, userId: member.id })
const methods = (verb, allow) => {
  if (!allow.includes(verb)) return new Response(null, { status: 405, headers: { Allow: allow.join(', '), 'Cache-Control': 'no-store' } })
}

async function api(request, holm, url) {
  const { pathname } = url
  const verb = request.method
  const member = holm.auth.getMember()
  if (pathname === '/api/session') {
    const badMethod = methods(verb, ['GET'])
    if (badMethod) return badMethod
    const next = url.searchParams.get('next') ?? '/'
    const redirect = /^\/(?:\?view=snippets|\?snippet=[A-Za-z0-9_-]{16,80})?$/.test(next) ? next : '/'
    return json({
      member: member ? { uid: member.id, displayName: member.name || 'Member', picture: member.picture ?? null } : null,
      loginURL: holm.auth.getLoginURL(redirect),
      logoutURL: member ? holm.auth.getLogoutURL() : null,
      accountURL: member ? holm.auth.getAccountURL('/') : null,
    })
  }
  const item = pathname.match(/^\/api\/snippets\/([^/]+)$/)
  if (!item && pathname !== '/api/snippets') return missing()
  if (!member?.id) fail(401, 'Sign in to open your snippets.')
  // Protect against stale tabs after switching Holm accounts in this browser.
  if (request.headers.get('x-carbon-account') !== member.id) fail(403, 'Your account changed. Reload this page.')
  const badMethod = methods(verb, item ? ['GET', 'PATCH', 'DELETE'] : ['GET', 'POST'])
  if (badMethod) return badMethod
  if (verb !== 'GET' && request.headers.get('origin') !== url.origin) fail(403, 'Expected a same-origin request.')
  const ds = holm.app.member.ds
  if (!item) {
    if (verb === 'GET') {
      const page = url.searchParams.get('page') ?? '0'
      if (!/^\d{1,4}$/.test(page)) fail(400, 'Invalid page.')
      const rows = ds.find(COLLECTION, {}, { limit: PAGE_SIZE, offset: Number(page) * PAGE_SIZE, order: 'desc' })
      return json(rows.map(row => ({ id: row.id, name: row.state.name ?? '' })))
    }
    const state = await read(request)
    const id = ds.insert(COLLECTION, { state })
    return json(view({ id, state }, member), 201)
  }
  const id = item[1]
  if (!ID.test(id)) return missing()
  if (verb === 'GET') {
    const row = ds.findOne(COLLECTION, id)
    return row ? json(view(row, member)) : missing()
  }
  const state = verb === 'PATCH' ? await read(request) : null
  const changed = ds.transaction(tx => {
    if (!tx.findOne(COLLECTION, id)) return false
    if (verb === 'DELETE') tx.delete(COLLECTION, { id })
    else tx.update(COLLECTION, { id }, { $set: { state } })
    return true
  })
  if (!changed) return missing()
  return json(state ? view({ id, state }, member) : { deleted: true })
}

export default {
  async fetch(request, { holm }) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return holm.web.fetch(request)
    try { return await api(request, holm, url) }
    catch (error) {
      if (error instanceof ApiError) return json({ error: error.message }, error.status)
      return json({ error: 'Snippet storage is unavailable. Try again.' }, 503)
    }
  },
}
