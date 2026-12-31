const collection = 'favorites';
const noStore = { 'Cache-Control': 'private, no-store' };
const json = (body, status = 200) => Response.json(body, { status, headers: noStore });
const validPath = (path) => typeof path === 'string' && /^[a-z0-9-]{1,30}\/[a-z0-9-]{1,100}$/.test(path);
const storedPaths = (row) => Array.isArray(row?.paths) ? row.paths.filter(validPath) : [];
const maxFavorites = 512;

function returnPath(url) {
  const value = url.searchParams.get('return');
  if (!value || value.length > 1000 || !/^\/(?!\/)/.test(value) || /[\\\x00-\x20\x7f]|%2f|%5c/i.test(value)) return '/';
  try {
    const target = new URL(value, url);
    if (target.origin === url.origin && !target.pathname.startsWith('//')) return target.pathname + target.search;
  }
  catch { /* invalid return URL */ }
  return '/';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.holm.web.fetch(request);
    const isSession = url.pathname === '/api/session';
    if (!isSession && url.pathname !== '/api/favorites') return json({ error: 'Not found' }, 404);
    const { method } = request;
    if (method !== 'GET' && (isSession || method !== 'POST')) {
      return new Response(null, { status: 405, headers: { ...noStore, Allow: isSession ? 'GET' : 'GET, POST' } });
    }
    try {
      const { auth } = env.holm;
      const member = auth.getMember();
      if (isSession) return json(member ? {
        member: { id: member.id, name: member.name, picture: member.picture }, logoutURL: auth.getLogoutURL()
      } : { member: null, loginURL: auth.getLoginURL(returnPath(url)) });
      if (!member) return json({ error: 'Sign in required' }, 401);
      // The cookie determines the member scope. The header only prevents an
      // old tab from reading or editing a different account after a switch.
      if (request.headers.get('X-Omni-Account') !== member.id) return json({ error: 'Account changed' }, 403);
      const ds = env.holm.app.member.ds;
      if (method === 'GET') return json({ paths: storedPaths(ds.findOne(collection, {})) });
      if (request.headers.get('origin') !== url.origin) return json({ error: 'Expected a same-origin request' }, 403);
      if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: 'Expected JSON' }, 415);
      if (Number(request.headers.get('content-length')) > 2048) return json({ error: 'Request too large' }, 413);
      const body = await request.arrayBuffer();
      if (body.byteLength > 2048) return json({ error: 'Request too large' }, 413);
      let input;
      try { input = JSON.parse(new TextDecoder().decode(body)); }
      catch { return json({ error: 'Invalid JSON' }, 400); }
      if (!validPath(input?.path) || typeof input.saved !== 'boolean') return json({ error: 'Invalid favorite' }, 400);
      const paths = ds.transaction((tx) => {
        const row = tx.findOne(collection, {});
        const previous = storedPaths(row);
        if (previous.includes(input.path) === input.saved) return previous;
        if (input.saved && previous.length >= maxFavorites) return null;
        const next = input.saved ? [input.path, ...previous] : previous.filter((path) => path !== input.path);
        if (row) tx.update(collection, { id: row.id }, { $set: { paths: next } });
        else tx.insert(collection, { paths: next });
        return next;
      });
      return paths ? json({ paths }) : json({ error: 'Favorites limit reached' }, 409);
    } catch {
      return json({ error: 'Holm favorites are unavailable' }, 503);
    }
  }
};
