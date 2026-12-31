const control = document.createElement('span');
control.className = 'holm-account-control';
const trigger = document.createElement('button');
trigger.type = 'button';
trigger.className = 'holm-account-trigger';
trigger.setAttribute('aria-haspopup', 'dialog');
control.append(trigger);

const dialog = document.createElement('dialog');
dialog.className = 'holm-account-dialog';
dialog.setAttribute('aria-labelledby', 'holm-account-title');
dialog.innerHTML = `
  <form method="dialog" class="holm-account-heading">
    <h2 id="holm-account-title">Holm account</h2>
    <button type="submit" aria-label="Close Holm account" autofocus>Close</button>
  </form>
  <p data-name></p>
  <p data-guest-storage-note hidden>Tasks stay in this browser profile, even after you sign out. People using the same
    profile can see the same tasks. Sign in to set up optional encrypted sync.</p>
  <section aria-label="Private backup on Holm" hidden>
    <h3>Private backup on Holm</h3>
    <p>Export a JSON backup from <strong>Settings → Sync &amp; Backup → Import/Export</strong>,
      then choose it below. Uploading replaces the previous copy. The file is not end-to-end encrypted.</p>
    <label>Backup JSON file (up to 900 KiB)<br><input type="file" accept=".json,application/json"></label>
    <div class="holm-account-actions">
      <button type="button" data-save>Upload or replace backup</button>
      <button type="button" data-download>Download backup</button>
      <button type="button" data-delete>Delete backup</button>
    </div>
    <p>To restore, download the file and import it in the same settings screen.
      Import replaces the local workspace; export your current workspace first.</p>
  </section>
  <p role="status"></p>
  <div class="holm-account-actions">
    <a data-login hidden>Sign in with Holm</a>
    <a data-account hidden>Account</a>
    <button type="button" data-logout hidden>Sign out</button>
  </div>`;
document.body.append(dialog);
const get = (selector) => dialog.querySelector(selector);
const name = get('[data-name]'), status = get('[role="status"]');
const storageNote = get('[data-guest-storage-note]');
const backup = get('section'), picker = get('input'), login = get('[data-login]');
const account = get('[data-account]'), logout = get('[data-logout]');
const actions = backup.querySelectorAll('button, input');
let session, refreshing, busy = false;

function sameOrigin(value) {
  if (!value) return;
  try {
    const url = new URL(value, location.origin);
    if (url.origin === location.origin && !url.username && !url.password) return url.href;
  } catch { /* ignore malformed links */ }
}
function setLink(element, url) {
  const href = sameOrigin(url);
  element.hidden = !href;
  if (href) element.href = href;
  else element.removeAttribute('href');
}
// Never let Angular's offline cache handle account or backup traffic.
const request = (path, { headers, ...options } = {}) => {
  const url = sameOrigin(path);
  if (!url) throw new Error('Expected a same-origin URL');
  return fetch(url, {
    cache: 'no-store', redirect: 'error', credentials: 'same-origin',
    referrerPolicy: 'same-origin', signal: AbortSignal.timeout(12000),
    ...options, headers: { 'ngsw-bypass': '1', ...headers },
  });
};

function render(next) {
  if (session?.member?.id !== next?.member?.id) {
    picker.value = '';
    status.textContent = '';
  }
  session = next;
  const member = session?.member;
  trigger.setAttribute('aria-label', member ? 'Holm account' : 'Holm sign-in');
  trigger.title = member ? 'Holm account' : 'Holm sign-in';
  trigger.replaceChildren();
  const picture = sameOrigin(member?.picture);
  if (picture) {
    const img = new Image(26, 26);
    img.alt = '';
    img.src = picture;
    trigger.append(img);
  } else {
    trigger.textContent = member ? (member.name?.trim()[0]?.toUpperCase() || 'H') : 'Sign in';
  }
  name.textContent = member ? 'Signed in as ' + (member.name || 'a Holm member') :
    session ? 'Not signed in.' : 'Holm account status is unavailable.';
  storageNote.hidden = session?.member !== null;
  backup.hidden = !member;
  setLink(login, session?.loginURL);
  setLink(account, session?.accountURL);
  logout.hidden = !sameOrigin(session?.logoutURL);
}
function mount() {
  if (!control.isConnected) document.querySelector('main-header > .wrapper')?.append(control);
}
function refresh() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const response = await request('/api/holm-session');
      if (!response.ok) throw new Error('session');
      render(await response.json());
    } catch { render(undefined); }
    finally { refreshing = null; }
  })();
  return refreshing;
}

trigger.addEventListener('click', () => { dialog.showModal(); void refresh(); });
dialog.addEventListener('keydown', (event) => event.stopPropagation());
dialog.addEventListener('close', () => { picker.value = ''; status.textContent = ''; });
new MutationObserver(mount).observe(document.body, { childList: true, subtree: true });
window.addEventListener('focus', refresh);
window.addEventListener('pageshow', refresh);
render(undefined);
mount();
void refresh();

async function operate(action) {
  const member = session?.member?.id;
  if (!member || busy) return;
  busy = true;
  actions.forEach((button) => { button.disabled = true; });
  logout.disabled = true;
  try { await action(member); }
  catch { if (session?.member?.id === member) status.textContent = 'Request failed. Check your Holm session and try again.'; }
  finally {
    actions.forEach((button) => { button.disabled = false; });
    logout.disabled = false;
    busy = false;
  }
}
async function backupRequest(member, method, file) {
  const headers = { 'X-SP-Backup-Member': member };
  if (file) headers['Content-Type'] = 'application/json';
  const response = await request('/api/holm-backup', { method, headers, body: file });
  if (response.status === 401 || response.status === 403) await refresh();
  return response;
}
get('[data-save]').onclick = () => operate(async (member) => {
  const file = picker.files[0];
  if (!file) { status.textContent = 'Choose a JSON export first.'; return; }
  if (file.size > 900 * 1024) { status.textContent = 'Choose a backup no larger than 900 KiB.'; return; }
  const response = await backupRequest(member, 'PUT', file);
  if (session?.member?.id !== member) return;
  if (response.status === 400) { status.textContent = 'That file is not a Super Productivity JSON export.'; return; }
  if (response.status === 413) { status.textContent = 'This backup exceeds the upload limit.'; return; }
  if (!response.ok) throw new Error('upload');
  picker.value = '';
  status.textContent = 'Backup saved on Holm.';
});
get('[data-download]').onclick = () => operate(async (member) => {
  const response = await backupRequest(member, 'GET');
  if (session?.member?.id !== member) return;
  if (response.status === 404) { status.textContent = 'No backup is saved for this account.'; return; }
  if (!response.ok) throw new Error('download');
  const blob = await response.blob();
  if (session?.member?.id !== member) return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'super-productivity-holm-backup.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status.textContent = 'Backup downloaded.';
});
get('[data-delete]').onclick = () => {
  if (confirm('Delete the backup stored on Holm? This does not delete local tasks.')) void operate(async (member) => {
    if (!(await backupRequest(member, 'DELETE')).ok) throw new Error('delete');
    if (session?.member?.id === member) status.textContent = 'Backup removed from Holm.';
  });
};
logout.onclick = () => operate(async () => {
  const url = sameOrigin(session?.logoutURL);
  if (!url || !(await request(url, { method: 'POST', headers: { Accept: 'application/json' } })).ok) throw new Error('sign out');
  location.reload();
});
