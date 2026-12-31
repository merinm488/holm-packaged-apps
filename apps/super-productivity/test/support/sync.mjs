import { at, ok, until, visitor } from '../../../../scripts/browser.mjs';

export const app = 'super-productivity';
const session = '/api/holm-sync/session';
const file = '/api/holm-sync/file?path=';
export const primary = file + 'sync-data.json';
export const password = 'disposable-sync-test-password-123';
export const item = (page, title) => page.locator('task-title').getByText(title, { exact: true });
export const sync = (page) => page.locator('button.sync-btn').first().click();
export const memberId = async (page) => (await (await page.request.get(at(app, session))).json()).memberId;
export const readPrimary = async (page, id = null) => {
  id ??= await memberId(page);
  return page.request.get(at(app, primary), { headers: { 'X-SP-Sync-Member': id } });
};
export const primaryResponse = (page, method, statuses = [200]) => {
  const pending = page.waitForResponse((r) => r.url() === at(app, primary) && r.request().method() === method && statuses.includes(r.status()), { timeout: 35_000 });
  void pending.catch(() => {}); // Report the original action error if it throws first.
  return pending;
};

export async function clearFixture(page) {
  // The fixtures are fake members on the suite's disposable node, not real users.
  const id = await memberId(page);
  for (const name of ['sync-data.json', 'sync-data.json.bak', 'sync-ops.json', 'sync-ops.json.bak', 'sync-state.json', 'sync-state.json.bak']) {
    const url = at(app, file + name);
    const headers = { 'X-SP-Sync-Member': id };
    const existing = await page.request.get(url, { headers });
    if (existing.status() === 404) continue;
    if (!existing.ok()) throw new Error(`Fixture read failed: ${existing.status()}`);
    const { rev } = await existing.json();
    const removed = await page.request.delete(url, { headers: { ...headers, Origin: at(app).slice(0, -1), 'X-Sync-Revision': rev } });
    if (!removed.ok()) throw new Error(`Fixture reset failed: ${removed.status()}`);
  }
}

export async function view(person) {
  const page = await visitor(app, person.session);
  return page;
}
export async function open(page) {
  await page.goto(at(app));
  await page.locator('button.sync-btn').first().waitFor({ state: 'visible' });
}
export async function add(page, title) {
  const input = page.locator('add-task-bar.global .main-input');
  if (!(await input.isVisible())) await page.locator('.tour-addBtn').click();
  await input.fill(title);
  await page.locator('.e2e-add-task-submit').click();
  await item(page, title).waitFor();
  if (await input.isVisible()) await page.keyboard.press('Escape');
}
export async function chooseHolm(page, { advanced = false } = {}) {
  await sync(page);
  await page.getByRole('button', { name: /Use WebDAV, Dropbox or a folder/i }).click();
  await page.locator('formly-field-mat-select mat-select').first().click();
  await page.getByRole('option', { name: /Holm \(experimental/i }).click();
  if (advanced) {
    await page.getByText('Advanced Config', { exact: true }).first().click();
    ok(!(await page.getByRole('checkbox', { name: /Surgical sync/i }).isVisible()), 'Holm does not offer split-file sync');
  }
  await page.getByRole('button', { name: /Save & Enable Sync/i }).click();
  const dialog = page.locator('mat-dialog-container').last();
  await dialog.locator('.e2e-setup-encrypt-password').waitFor();
  return dialog;
}
export async function enterKey(dialog) {
  await dialog.locator('.e2e-setup-encrypt-password').fill(password);
  await dialog.locator('.e2e-setup-encrypt-confirm-password').fill(password);
}
export const submitKey = (dialog) => dialog.getByRole('button', { name: /Encrypt & Continue/i }).click();

// Capture only the primary PUTs, after the engine has already read the base.
export async function installPutBarrier(pages) {
  let arrivals = 0;
  let arrived, release;
  const both = new Promise((r) => { arrived = r; });
  const gate = new Promise((r) => { release = r; });
  for (const page of pages) {
    await page.exposeFunction('__holdSyncPut', () => {
      if (++arrivals === pages.length) arrived();
      return gate;
    });
    await page.addInitScript((path) => {
      const original = window.fetch;
      window.fetch = function (input, init) {
        const url = new URL(typeof input === 'string' ? input : input.url ?? input, location.origin);
        const method = init?.method || input.method;
        if (window.__holdSync && method === 'PUT' && url.pathname + url.search === path) {
          return window.__holdSyncPut().then(() => original.apply(this, arguments));
        }
        return original.apply(this, arguments);
      };
    }, primary);
  }
  return {
    async arm() { await Promise.all(pages.map((p) => p.evaluate(() => { window.__holdSync = true; }))); },
    async race(actions) {
      const hits = pages.map((p) => primaryResponse(p, 'PUT', [200, 409]));
      try {
        await actions();
        await until(() => arrivals >= pages.length, 'both apps reached the primary-write barrier', 25_000);
        await both;
      } finally { release(); }
      const replies = await Promise.all(hits);
      ok(replies.map((r) => r.status()).sort().join() === '200,409', 'only one concurrent write succeeds');
      return { winner: replies[0].status() === 200 ? 0 : 1, replies };
    },
  };
}
