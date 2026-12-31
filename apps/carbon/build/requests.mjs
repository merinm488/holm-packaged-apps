export async function request(path, { body, empty = false, headers, ...options } = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (empty && response.type === 'opaqueredirect') return
  const data = empty ? null : await response.json().catch(() => null)
  if (!response.ok || (!empty && data === null)) {
    const error = new Error(data?.error || 'Holm is unavailable. Try again.')
    error.status = response.status
    throw error
  }
  return data
}

export const snippetHref = id => `/?snippet=${encodeURIComponent(id)}`
export const snippetAPI = (account, defaultCode = '') => {
  const headers = { 'X-Carbon-Account': account }
  const item = id => `/api/snippets/${encodeURIComponent(id)}`
  const send = (url, options) => request(url, { headers, ...options })
  const state = data => ({ ...data, code: data.code ?? defaultCode })
  return {
    list: (page, signal) => send(`/api/snippets?page=${page}`, { signal }),
    get: (id, signal) => send(item(id), { signal }),
    create: data => send('/api/snippets', { method: 'POST', body: state(data) }),
    update: (id, data) => send(item(id), { method: 'PATCH', body: state(data) }),
    delete: id => send(item(id), { method: 'DELETE' }),
  }
}
