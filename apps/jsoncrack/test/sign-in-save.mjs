import { at, finish, ok, people, until, visitor } from '../../../scripts/browser.mjs';

const app = 'jsoncrack';
const origin = new URL(at(app)).origin;
const page = await visitor(app);
const contents = JSON.stringify({ workflow: 'Sign-in save example' }, null, 2);
const title = 'Save this draft after sign-in';
const creates = [];
page.on('request', request => {
  if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/documents') creates.push(request);
});

async function finishDevSignIn(browserPage, redirect, email) {
  await browserPage.goto(at(app, '/auth/dev/login?' + new URLSearchParams({ redirect })));
  const form = browserPage.locator('form.dev-login-form');
  await form.locator('[name="first_name"]').fill('Draft');
  await form.locator('[name="last_name"]').fill('Tester');
  await form.locator('[name="email"]').fill(email);
  await form.locator('button[type="submit"]').click();
}

await page.goto(at(app, '/editor'));
await page.locator('.monaco-editor .view-lines').click();
await page.keyboard.press('ControlOrMeta+A');
await page.evaluate(text => navigator.clipboard.writeText(text), contents);
await page.keyboard.press('ControlOrMeta+V');
await page.getByRole('button', { name: 'Holm account' }).click();
await page.getByRole('menuitem', { name: 'Sign in', exact: true }).click();
const dialog = page.getByRole('dialog', { name: 'Sign in to Holm' });
await dialog.getByLabel('Document name').fill(title);
ok(await dialog.getByRole('checkbox', { name: 'Save this draft to Holm after signing in' }).isChecked(), 'one Sign in action offers to save the edited draft');
await dialog.getByRole('button', { name: 'Continue to sign in' }).click();
await page.waitForURL(url => url.pathname === '/auth/login');
const redirect = new URL(page.url()).searchParams.get('redirect');
const returnTo = new URL(redirect, origin);
const key = returnTo.searchParams.get('pending');
ok(returnTo.origin === origin && returnTo.pathname === '/editor' && /^[0-9a-f-]{36}$/.test(key), 'Holm sign-in receives only a local return path and opaque draft key');
ok(!creates.length && !redirect.includes('example'), 'the draft is not sent before login');

// A copied resume URL has no draft payload in a different signed-in browser.
const unrelatedTab = await visitor(app, people(app)[2].session);
await unrelatedTab.goto(returnTo.href);
await until(() => unrelatedTab.getByRole('status').filter({ hasText: 'No pending draft in this tab.' }).isVisible(), 'a return link in another browser cannot cause a save');

// Complete real Holm authentication on the disposable node, preserving the original tab.
await finishDevSignIn(page, redirect, 'jsoncrack-draft@test.local');
await page.waitForURL(url => url.pathname === '/editor' && url.searchParams.has('doc'));
await until(() => page.getByRole('status').filter({ hasText: 'Saved to Holm.' }).isVisible(), 'the draft is saved on return without a second click');
await until(() => page.locator('svg').getByText('Sign-in save example', { exact: false }).first().isVisible(), 'the original draft stays open in the editor');
const link = new URL(page.url());
ok(!link.searchParams.has('pending') && creates.length === 1, 'the return key is consumed and exactly one document is created');
ok(JSON.stringify(await page.evaluate(() => Object.keys(sessionStorage))).includes('pendingDraft') === false, 'the pending local snapshot is removed after the save');
const id = link.searchParams.get('doc');
const saved = await (await page.request.get(at(app, '/api/documents/' + id))).json();
ok(saved.title === title && saved.contents === contents, 'the stored document contains the exact name and text chosen before sign-in');

const { member } = await (await page.request.get(at(app, '/api/me'))).json();
const headers = { Origin: origin, 'X-JSON-Crack-Member': member.id, 'Content-Type': 'application/json' };
const replay = await page.request.post(at(app, '/api/documents'), { headers, data: { draftKey: key, title, contents, format: 'json' } });
ok(replay.status() === 200 && (await replay.json()).id === id, 'retrying the same save key cannot make a duplicate');
await page.reload();
await until(() => page.getByRole('status').filter({ hasText: 'Saved to Holm.' }).isVisible(), 'refresh reopens the saved document instead of creating another');
const { documents } = await (await page.request.get(at(app, '/api/documents'))).json();
ok(documents.length === 1 && documents[0].id === id, 'the library has exactly one new document');
ok((await page.request.delete(at(app, '/api/documents/' + id), { headers })).ok(), 'the test removes its sample document');

const localOnly = await visitor(app);
await localOnly.goto(at(app, '/editor'));
await localOnly.locator('.monaco-editor .view-lines').click();
await localOnly.keyboard.press('ControlOrMeta+A');
await localOnly.evaluate(() => navigator.clipboard.writeText('{"workflow":"Local-only sign-in draft"}'));
await localOnly.keyboard.press('ControlOrMeta+V');
await localOnly.getByRole('button', { name: 'Holm account' }).click();
await localOnly.getByRole('menuitem', { name: 'Sign in', exact: true }).click();
const localDialog = localOnly.getByRole('dialog', { name: 'Sign in to Holm' });
await localDialog.getByRole('checkbox', { name: 'Save this draft to Holm after signing in' }).uncheck();
ok(!(await localDialog.getByLabel('Document name').isVisible()), 'the same Sign in flow does not require a name when saving is unchecked');
await localDialog.getByRole('button', { name: 'Continue to sign in' }).click();
await localOnly.waitForURL(url => url.pathname === '/auth/login');
await finishDevSignIn(localOnly, new URL(localOnly.url()).searchParams.get('redirect'), 'jsoncrack-local-draft@test.local');
await until(() => localOnly.getByRole('status').filter({ hasText: 'Signed in. Your draft is still local.' }).isVisible(), 'sign-in without saving returns to the local editor');
await until(() => localOnly.locator('svg').getByText('Local-only sign-in draft', { exact: false }).first().isVisible(), 'the local-only edit is still present after sign-in');
const localLibrary = await (await localOnly.request.get(at(app, '/api/documents'))).json();
ok(!localLibrary.documents.length && !new URL(localOnly.url()).search, 'sign-in without saving does not create a Holm document');

await finish();
