const TABLE = 'documents';
const DOC_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const FORMATS = new Set(['json', 'yaml', 'csv', 'xml']);
const MAX_BYTES = 256 * 1024;
const MAX_BODY = 900 * 1024;
const MAX_DOCUMENTS = 100;
const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const size = text => new TextEncoder().encode(text).length;
const json = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { ...privateHeaders, ...headers } });
const fail = (status, message, headers) => json({ message }, status, headers);
const notFound = () => fail(404, 'Document not found.');

function metadata(doc) {
  return { id: doc.id, title: doc.title, format: doc.format };
}
function document(doc) {
  return { ...metadata(doc), contents: doc.contents, revision: doc.revision };
}

function saveFields(body) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title || title.length > 100 || typeof body.contents !== 'string' || !FORMATS.has(body.format))
    return null;
  return { title, contents: body.contents, format: body.format };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const { auth, app, web } = env.holm;
    if (pathname !== '/api' && !pathname.startsWith('/api/')) return web.fetch(request);
    const me = pathname === '/api/me';
    const collection = pathname === '/api/documents';
    const match = /^\/api\/documents\/([0-9a-f-]+)$/.exec(pathname);
    const id = match && DOC_ID.test(match[1]) ? match[1] : null;
    const allowed = me ? ['GET'] : collection ? ['GET', 'POST'] : id ? ['GET', 'PUT', 'DELETE'] : null;
    if (!allowed) return fail(404, 'Unknown API route.');
    const method = request.method;
    if (!allowed.includes(method)) return fail(405, 'Method not allowed.', { Allow: allowed.join(', ') });

    const member = auth.getMember();
    if (me) {
      const id = url.searchParams.get('doc');
      const pending = url.searchParams.get('pending');
      const returnTo = id && DOC_ID.test(id) ? '/editor?doc=' + id
        : pending && DOC_ID.test(pending) ? '/editor?pending=' + pending : '/editor';
      return json({
        member: member ? { id: member.id, name: member.name || 'Holm member' } : null,
        loginURL: auth.getLoginURL(returnTo),
        ...(member && { accountURL: auth.getAccountURL(returnTo), logoutURL: auth.getLogoutURL() }),
      });
    }
    if (!member) return fail(401, 'Sign in to access saved documents.');
    const ds = app.ds;
    if (method === 'GET') {
      if (collection) {
        const owned = ds.find(TABLE, { owner: member.id }, { limit: MAX_DOCUMENTS, order: 'desc' });
        return json({ documents: owned.map(metadata) });
      }
      const doc = ds.findOne(TABLE, { id, owner: member.id });
      return doc ? json(document(doc)) : notFound();
    }

    if (request.headers.get('origin') !== url.origin || request.headers.get('sec-fetch-site') === 'cross-site')
      return fail(403, 'Only same-origin changes are allowed.');
    if (request.headers.get('x-json-crack-member') !== member.id)
      return fail(409, 'Your account changed. Reload before editing saved documents.');
    if (id && ds.findOne(TABLE, id)?.owner !== member.id) return notFound();
    if (method === 'DELETE') {
      ds.delete(TABLE, { id, owner: member.id });
      return json({ deleted: true });
    }

    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || ''))
      return fail(415, 'Send an application/json request.');
    if (Number(request.headers.get('content-length')) > MAX_BODY) return fail(413, 'Save request is too large.');
    const raw = await request.text();
    if (size(raw) > MAX_BODY) return fail(413, 'Save request is too large.');
    let body;
    try { body = JSON.parse(raw); } catch { return fail(400, 'Invalid JSON request.'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'Expected a JSON object.');

    const fields = saveFields(body);
    if (!fields) return fail(422, 'Enter a name and select JSON, YAML, CSV, or XML.');
    if (size(fields.contents) > MAX_BYTES) return fail(413, 'Saved documents are limited to 256 KiB. Use the file export for larger drafts.');

    if (collection) {
      const { draftKey } = body;
      if (draftKey !== undefined && (typeof draftKey !== 'string' || !DOC_ID.test(draftKey)))
        return fail(422, 'Invalid draft save reference.');
      return ds.transaction(tx => {
        // A reload or a retry after a dropped response must not create a second document.
        const previous = draftKey && tx.findOne(TABLE, { owner: member.id, draftKey });
        if (previous) return json(document(previous));
        if (tx.count(TABLE, { owner: member.id }) >= MAX_DOCUMENTS) return fail(409, 'Your library has reached 100 documents.');
        const doc = { id: crypto.randomUUID(), owner: member.id, revision: 1, ...fields, ...(draftKey && { draftKey }) };
        tx.insert(TABLE, doc);
        return json(document(doc), 201);
      });
    }
    if (!Number.isSafeInteger(body.revision) || body.revision < 1) return fail(422, 'A saved revision is required.');
    return ds.transaction(tx => {
      const existing = tx.findOne(TABLE, id);
      if (!existing || existing.owner !== member.id) return notFound();
      if (existing.revision !== body.revision)
        return fail(409, 'Another session saved a newer version. Open it again or use Save as new to keep your edits.');
      const update = { ...fields, revision: existing.revision + 1 };
      tx.update(TABLE, { id, owner: member.id }, { $set: update });
      return json(document({ ...existing, ...update }));
    });
  },
};
