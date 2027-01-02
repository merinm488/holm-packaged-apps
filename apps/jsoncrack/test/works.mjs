import { at, finish, ok, people, until, visitor } from '../../../scripts/browser.mjs';

const app = 'jsoncrack';
const origin = at(app).replace(/\/$/, '');
const [asha, ben] = people(app);
const anonymous = await visitor(app);
const owner = await visitor(app, asha.session);
const other = await visitor(app, ben.session);
const contents = JSON.stringify({ project: 'Project Beacon', releases: [
  { version: '1.0', status: 'shipped' }, { version: '1.1', status: 'planned' },
], stack: { language: 'TypeScript', environment: 'browser' } }, null, 2);
const title = 'Project Beacon release plan';
const avatar = page => page.getByRole('button', { name: 'Holm account' });
const docs = async page => {
  await avatar(page).click();
  await page.getByRole('menuitem', { name: 'Saved documents' }).click();
};
const fileMenu = page => page.getByRole('button', { name: 'File', exact: true }).click();
const fileItems = page => page.getByRole('menu', { name: 'File', exact: true }).getByRole('menuitem');
const dialog = page => page.getByRole('dialog', { name: 'Saved documents' });
const saveDialog = page => page.getByRole('dialog', { name: 'Save to Holm' });
const graphHas = (page, text) => page.locator('svg').getByText(text, { exact: false }).first().isVisible();
const openEditor = page => page.goto(at(app, '/editor'));
const edit = async (page, source) => {
  await page.locator('.monaco-editor .view-lines').click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.evaluate(text => navigator.clipboard.writeText(text), source);
  await page.keyboard.press('ControlOrMeta+V');
};
const api = (page, path, options) => page.request.fetch(at(app, '/api' + path), options);
const mutation = (member, method, data) => ({ method, data, headers: {
  Origin: origin, 'X-JSON-Crack-Member': member, 'Content-Type': 'application/json',
} });

await anonymous.goto(at(app));
await anonymous.getByRole('link', { name: 'Docs', exact: true }).first().click();
await until(() => anonymous.frameLocator('iframe').first().getByRole('link', { name: 'See the upstream examples' }).isVisible(), 'Docs displays a local alternative to the external demo frames');
await openEditor(anonymous);
await avatar(anonymous).click();
await until(() => anonymous.getByRole('menuitem', { name: 'Sign in', exact: true }).isVisible(), 'top-right avatar offers sign-in without requiring an account');
ok((await anonymous.getByRole('menu', { name: 'Holm account' }).getByRole('menuitem').allTextContents()).join(',') === 'Sign in', 'the signed-out avatar menu has just one action');
const avatarBounds = await avatar(anonymous).boundingBox();
ok(avatarBounds.x > 1000 && avatarBounds.y < 100, 'the account avatar is in the top-right toolbar');
await anonymous.keyboard.press('Escape');
await fileMenu(anonymous);
await until(async () => (await fileItems(anonymous).allTextContents()).join(',') === 'Import,Export', 'signed-out File menu only shows Import and Export');
await anonymous.keyboard.press('Escape');
await edit(anonymous, '{"anonymous":"Local Preview"}');
await until(() => graphHas(anonymous, 'Local Preview'), 'local Monaco edits render an interactive graph while signed out');
await anonymous.locator('.mantine-ThemeIcon-root[style*="bottom: 10px"]').hover();
await until(() => anonymous.getByRole('tooltip').filter({ hasText: 'Saved documents and autosaved edits are stored on your Holm node.' }).isVisible(), 'the graph tooltip explains Holm storage instead of implying all data stays local');
ok((await api(anonymous, '/documents')).status() === 401, 'signed-out browser cannot read the library');

await openEditor(owner);
await docs(owner);
await until(() => dialog(owner).getByText('No saved documents yet. Choose File → Save to Holm to add a draft.').isVisible(), 'the empty private library explains how to save a draft');
await dialog(owner).getByRole('button', { name: 'Close' }).click();
await edit(owner, contents);
await until(() => graphHas(owner, 'Project Beacon'), 'edited JSON appears in the rendered graph');
ok(!(await (await api(owner, '/documents')).json()).documents.length, 'a signed-in local draft is not uploaded without choosing to save');
await fileMenu(owner);
await until(async () => (await fileItems(owner).allTextContents()).join(',') === 'Import,Export,Save to Holm', 'signed-in File menu adds Save to Holm alongside Import and Export');
const [exported] = await Promise.all([owner.waitForEvent('download'), owner.getByRole('menuitem', { name: 'Export' }).click()]);
ok(exported.suggestedFilename() === 'jsoncrack.json', 'File → Export still downloads the editor contents');
await fileMenu(owner);
await owner.getByRole('menuitem', { name: 'Import' }).click();
await until(() => owner.getByRole('dialog', { name: 'Import File' }).isVisible(), 'File → Import still opens the upstream import dialog');
await owner.keyboard.press('Escape');
await fileMenu(owner);
await owner.getByRole('menuitem', { name: 'Save to Holm' }).click();
await saveDialog(owner).getByLabel('Document name').fill(title);
await saveDialog(owner).getByRole('button', { name: 'Save to Holm', exact: true }).click();
await until(() => owner.getByRole('status').filter({ hasText: 'Saved to Holm.' }).isVisible(), 'owner saves a named document directly from File');
const link = owner.url();
const id = new URL(link).searchParams.get('doc');
const path = '/documents/' + id;
const ownerId = (await (await api(owner, '/me')).json()).member.id;
let response = await api(owner, path);
ok(response.status() === 200 && (await response.json()).contents === contents, 'the saved document contains the actual editor contents');
ok(response.headers()['cache-control']?.includes('no-store'), 'private JSON responses cannot be cached');
ok((await api(anonymous, path)).status() === 401, 'a signed-out visitor cannot read the saved link');
const signedOutLink = await visitor(app);
await signedOutLink.goto(link);
await until(() => signedOutLink.getByRole('status').filter({ hasText: 'Sign in to open this saved document.' }).isVisible(), 'a private document bookmark prompts its owner to sign in');
await avatar(signedOutLink).click();
await signedOutLink.getByRole('menuitem', { name: 'Sign in', exact: true }).click();
await signedOutLink.waitForURL(url => url.pathname === '/auth/login');
ok(new URL(signedOutLink.url()).searchParams.get('redirect') === '/editor?doc=' + id, 'signing in preserves the private document bookmark');

const reopened = await visitor(app, asha.session);
await openEditor(reopened);
await docs(reopened);
const chooser = dialog(reopened).getByRole('combobox', { name: 'Open a document' });
await chooser.click();
await chooser.fill('Beacon');
await reopened.getByRole('option', { name: title, exact: true }).click();
await until(() => graphHas(reopened, 'Project Beacon'), 'owner reopens a document from the searchable dropdown in a fresh browser profile');
ok(new URL(reopened.url()).searchParams.get('doc') === id, 'reopening keeps the stable document URL');
if (process.env.JSONCRACK_SCREENSHOT) await reopened.screenshot({ path: process.env.JSONCRACK_SCREENSHOT });

await other.goto(link);
await until(() => other.getByRole('status').filter({ hasText: 'Document not found.' }).isVisible(), 'the bookmark does not open for a different account');
const otherId = (await (await api(other, '/me')).json()).member.id;
ok((await api(other, path)).status() === 404, 'another account cannot read the saved document');
ok(!(await (await api(other, '/documents')).json()).documents.length, 'another account cannot list the owner’s documents');
const change = { title, contents: '{"updated":"Kept private"}', format: 'json', revision: 1 };
ok((await api(other, path, mutation(otherId, 'PUT', change))).status() === 404, 'another account cannot update the saved document');
ok((await api(other, path, mutation(otherId, 'DELETE'))).status() === 404, 'another account cannot delete the saved document');
ok((await api(owner, path + '/reader', mutation(ownerId, 'PUT', { reader: otherId }))).status() === 404, 'the former sharing API is not available');
ok((await api(owner, path, { ...mutation(ownerId, 'PUT', change), headers: { ...mutation(ownerId, 'PUT').headers, Origin: 'https://example.invalid' } })).status() === 403, 'server rejects cross-origin writes');

await edit(owner, change.contents);
await until(() => owner.getByRole('status').filter({ hasText: 'Saving…' }).isVisible(), 'owner sees an in-progress autosave');
await until(() => graphHas(owner, 'Kept private'), 'a reopened document remains editable by the owner');
await until(async () => (await (await api(owner, path)).json()).revision === 2, 'owner edits autosave to the same document without a button');
const savedStatus = owner.getByRole('status').filter({ hasText: 'Saved to Holm.' });
await until(() => savedStatus.isVisible(), 'the toolbar icon reports that autosave finished');
await savedStatus.hover();
await until(() => owner.getByRole('tooltip').filter({ hasText: 'Saved to Holm.' }).isVisible(), 'hovering the status icon shows the save state without a permanent status row');
response = await api(owner, path, mutation(ownerId, 'PUT', change));
ok(response.status() === 409, 'an old revision cannot overwrite a newer save');
await edit(reopened, '{"conflict":"Unsaved stale edit"}');
await until(() => reopened.getByRole('status').filter({ hasText: 'Not saved:' }).isVisible(), 'autosave reports a revision conflict and does not overwrite');
await until(() => graphHas(reopened, 'Unsaved stale edit'), 'conflicting changes stay in the editor so the owner can keep a copy');
ok((await (await api(owner, path)).json()).contents.includes('Kept private'), 'a stale editor does not replace the newer saved contents');
await docs(owner);
await until(() => dialog(owner).getByRole('combobox', { name: 'Open a document' }).isEnabled(), 'saved documents use one compact dropdown');
ok(!(await dialog(owner).getByText(/sharing code|grant read-only|copy link/i).count()), 'the library has no sharing controls');
ok(!(await dialog(owner).getByText(/only you can open|autosave is on/i).count()), 'the extra library copy is absent');
ok(await dialog(owner).getByRole('button', { name: 'Delete', exact: true }).isVisible(), 'the current document uses the short Delete label');
const close = dialog(owner).getByRole('button', { name: 'Close', exact: true });
const [modalBounds, closeBounds] = await Promise.all([dialog(owner).boundingBox(), close.boundingBox()]);
ok(!(await close.textContent()).trim() && await close.locator('svg').count() === 1 &&
  closeBounds.x > modalBounds.x + modalBounds.width - 60 && closeBounds.y < modalBounds.y + 40, 'the library closes with the top-right cross');
await close.click();
await dialog(owner).waitFor({ state: 'hidden' });
ok(!(await owner.getByRole('button', { name: 'New', exact: true }).count()), 'the editor does not show a separate draft button');
await fileMenu(owner);
await owner.getByRole('menuitem', { name: 'New', exact: true }).click();
await edit(owner, '{"scratch":"Local only after leaving the document"}');
await until(() => graphHas(owner, 'Local only after leaving the document'), 'leaving an owned document returns to local-only editing');
ok(!new URL(owner.url()).searchParams.has('doc') && (await (await api(owner, path)).json()).revision === 2, 'a new local draft does not replace the previously open save');
ok((await api(owner, path, mutation(ownerId, 'DELETE'))).status() === 200, 'owner can delete the saved original');
ok((await api(owner, path)).status() === 404, 'the deleted link no longer resolves');

await finish();
