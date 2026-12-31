const localKey = 'bookmarkedTools';
const pending = [];
const listeners = new Set();
let state = { session: null, paths: [], revision: 0, error: '', signingOut: false };
let tail = Promise.resolve();
let refreshing = false;

export const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const snapshot = () => state;
const publish = (next) => {
  state = { ...state, ...next };
  for (const notify of listeners) notify();
};
const enqueue = (action) => { tail = tail.then(action); return tail; };

function localPaths() {
  try { return (localStorage.getItem(localKey) ?? '').split(',').filter(Boolean); }
  catch { return []; }
}

export function getBookmarkedToolPaths() {
  const account = state.session?.member?.id;
  if (!account) return localPaths();
  return pending.reduce((paths, item) => item.account === account ? edit(paths, item.path, item.saved) : paths, state.paths);
}
export const isBookmarked = (path) => getBookmarkedToolPaths().includes(path);
const edit = (paths, path, saved) => saved ? [path, ...paths.filter((p) => p !== path)] : paths.filter((p) => p !== path);
const samePaths = (a, b) => a.length === b.length && a.every((path, index) => path === b[index]);
export function sameOrigin(value) {
  try {
    if (typeof value !== 'string' || !value) return;
    const url = new URL(value, location.href);
    if (url.origin === location.origin && /^(http|https):$/.test(url.protocol)) return url.href;
  } catch { /* no remote or malformed URLs */ }
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    mode: 'same-origin', redirect: 'error', cache: 'no-store',
    signal: AbortSignal.timeout(5000), ...options
  });
  if (!response.ok) throw new Error('Account request failed');
  return response.json();
}
async function sync() {
  let session;
  try {
    session = await request(`/api/session?return=${encodeURIComponent(location.pathname + location.search)}`);
  } catch {
    publish({ error: 'Could not refresh the Holm account.' });
    return;
  }
  const member = session.member?.id;
  const changed = member !== state.session?.member?.id;
  // Never keep showing an earlier account's bookmarks when the identity changes.
  if (changed) publish({ session, paths: [], revision: state.revision + 1 });
  try {
    const { paths } = member ? await request('/api/favorites', { headers: { 'X-Omni-Account': member } }) : { paths: [] };
    reconcile({ session, paths, error: '' });
  } catch {
    publish({ session, error: 'Could not refresh account favorites.' });
  }
}
export function refresh() {
  if (refreshing || state.signingOut) return;
  refreshing = true;
  void enqueue(async () => { try { await sync(); } finally { refreshing = false; } });
}
export function startSession() {
  refresh();
  const onVisible = () => { if (!document.hidden) refresh(); };
  const onRestore = (event) => { if (event.persisted) refresh(); };
  const onStorage = (event) => {
    if (event.key === localKey && !state.session?.member) publish({ revision: state.revision + 1 });
  };
  const timer = setInterval(() => { if (state.session?.member) onVisible(); }, 10_000);
  window.addEventListener('focus', onVisible);
  window.addEventListener('pageshow', onRestore);
  window.addEventListener('storage', onStorage);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    clearInterval(timer);
    window.removeEventListener('focus', onVisible);
    window.removeEventListener('pageshow', onRestore);
    window.removeEventListener('storage', onStorage);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

function reconcile(next, completed) {
  const before = getBookmarkedToolPaths();
  if (completed) pending.splice(pending.indexOf(completed), 1);
  state = { ...state, ...next };
  publish({ revision: state.revision + Number(!samePaths(before, getBookmarkedToolPaths())) });
}

export function toggleBookmarked(path) {
  const saved = !isBookmarked(path);
  const account = state.session?.member?.id;
  if (!account) {
    localStorage.setItem(localKey, edit(localPaths(), path, saved).join(','));
    return;
  }
  // Upstream already updates the clicked control optimistically. Keep reads
  // synchronous and serialize writes, then refresh the views from server truth.
  const change = { account, path, saved };
  pending.push(change);
  void enqueue(async () => {
    try {
      const { paths } = await request('/api/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Omni-Account': account },
        body: JSON.stringify({ path, saved })
      });
      reconcile(state.session?.member?.id === account ? { paths, error: '' } : {}, change);
    } catch {
      await sync();
      reconcile({ error: 'Could not save the favorite. Check your account and try again.' }, change);
    }
  });
}

export function signOut() {
  const logout = sameOrigin(state.session?.logoutURL);
  if (!logout || state.signingOut) return;
  publish({ signingOut: true });
  void enqueue(async () => {
    try {
      await request(logout, { method: 'POST', headers: { Accept: 'application/json' } });
      location.reload();
    } catch {
      publish({ signingOut: false, error: 'Could not sign out. Try again.' });
    }
  });
}
