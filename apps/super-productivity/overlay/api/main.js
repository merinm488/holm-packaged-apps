import sync from './sync.js';

const sessionPath = '/api/holm-session';
const backupPath = '/api/holm-backup';
const storageKey = 'backups/super-productivity.json';
const maxBytes = 900 * 1024;
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (value, status = 200) => Response.json(value, { status, headers });
const empty = (status, extra = {}) => new Response(null, { status, headers: { ...headers, ...extra } });
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path.startsWith('/api/holm-sync/')) return sync.fetch(request, env);
    if (!path.startsWith('/api/')) return env.holm.web.fetch(request);
    if (path !== sessionPath && path !== backupPath) return empty(404);
    const methods = path === sessionPath ? ['GET'] : ['GET', 'PUT', 'DELETE'];
    const { method } = request;
    if (!methods.includes(method)) return empty(405, { Allow: methods.join(', ') });

    const { auth } = env.holm;
    try {
      const member = auth.getMember();
      if (path === sessionPath) return json(member ? {
        member: { id: member.id, name: member.name, picture: member.picture },
        accountURL: auth.getAccountURL('/'), logoutURL: auth.getLogoutURL(),
      } : { member: null, loginURL: auth.getLoginURL('/') });
      if (!member) return empty(401);
      // Holm's session determines the storage scope. This header only stops an
      // older tab from operating on a different account after a switch.
      if (request.headers.get('x-sp-backup-member') !== member.id) return json({ error: 'Account changed' }, 403);
      if (method !== 'GET' && request.headers.get('origin') !== url.origin) return json({ error: 'Expected a same-origin request' }, 403);

      const storage = env.holm.app.member.s3;
      if (method === 'GET') {
        const file = storage.get(storageKey);
        return file ? new Response(file.data, { headers: {
          ...headers, 'Content-Type': 'application/json',
          'Content-Disposition': 'attachment; filename="super-productivity-holm-backup.json"',
        } }) : empty(404);
      }
      if (method === 'DELETE') {
        storage.delete(storageKey);
        return empty(204);
      }
      if (request.headers.get('content-type') !== 'application/json') return empty(415);
      if (Number(request.headers.get('content-length')) > maxBytes) return empty(413);
      const bytes = await request.arrayBuffer();
      if (bytes.byteLength > maxBytes) return empty(413);
      let backup;
      try { backup = JSON.parse(new TextDecoder().decode(bytes)); }
      catch { return empty(400); }
      // This checks the export envelope, not import validity. Upstream checks
      // the complete data on restore; the package never loads it into the editor.
      if (!object(backup) || !Number.isFinite(backup.timestamp) ||
          !Number.isFinite(backup.crossModelVersion) || !object(backup.data?.task)) return empty(400);
      storage.put(storageKey, bytes, 'application/json');
      return empty(204);
    } catch {
      return empty(503);
    }
  },
};
