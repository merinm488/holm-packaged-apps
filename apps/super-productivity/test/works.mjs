import { readFile } from 'node:fs/promises';
import { at, finish, ok, people, until, visitor } from '../../../scripts/browser.mjs';

const app = 'super-productivity';
const task = 'Draft the trail map';
const settings = '/#/config?tab=5&section=IMEX_YEAH';
const [owner, other] = people(app);
const ownerPage = await visitor(app, owner.session);
const guest = await visitor(app);
const otherPage = await visitor(app, other.session);
const memberAt = async (page) => (await (await page.request.get(at(app, '/api/holm-session'))).json()).member.id;
const backup = (page, id, opts) => page.request.fetch(at(app, '/api/holm-backup'), {
  ...opts, headers: { 'X-SP-Backup-Member': id, ...opts?.headers },
});
const menu = (page) => page.getByRole('button', { name: 'Holm account', exact: true });
const status = (page, message) => page.getByRole('dialog', { name: 'Holm account' }).getByRole('status').filter({ hasText: message });
const taskRow = (page) => page.locator('task').getByText(task, { exact: true });
const addTask = async (page, title) => {
  await page.locator('main-header .tour-addBtn').click();
  const input = page.locator('add-task-bar textarea.main-input').filter({ visible: true });
  await input.fill(title);
  await input.press('Enter');
};

await guest.goto(at(app));
await addTask(guest, 'Pack a field notebook');
await until(() => guest.locator('task').getByText('Pack a field notebook', { exact: true }).isVisible(), 'guest can create a local task');
await guest.getByRole('button', { name: 'Holm sign-in' }).click();
const signIn = guest.getByRole('link', { name: 'Sign in with Holm' });
await until(async () => new URL(await signIn.getAttribute('href'), at(app)).pathname === '/auth/login', 'guest sees Holm sign-in');
ok(await guest.getByText('Tasks stay in this browser profile', { exact: false }).isVisible(), 'guest sees the local-storage note');
await signIn.click();
await until(() => new URL(guest.url()).pathname === '/auth/login', 'sign-in opens the node login page');

await ownerPage.goto(at(app));
await until(() => ownerPage.locator('.holm-account-trigger img').evaluate((img) => img.complete && img.naturalWidth > 0), 'member avatar loads');
await addTask(ownerPage, task);
await until(() => taskRow(ownerPage).isVisible(), 'member can create a task');
await ownerPage.reload();
await until(() => taskRow(ownerPage).isVisible(), 'task survives reload');

await ownerPage.goto(at(app, settings));
const exported = ownerPage.waitForEvent('download');
await ownerPage.getByRole('button', { name: /^Export data$/i }).click();
const file = await (await exported).path();
const bytes = await readFile(file);
ok(bytes.includes(task), 'upstream export contains the task');
await menu(ownerPage).click();
await until(() => ownerPage.getByText(`Signed in as ${owner.name}`).isVisible(), 'account menu shows the signed-in member');
await until(() => ownerPage.getByRole('link', { name: 'Account', exact: true }).isVisible(), 'account settings link is present');
ok(!(await ownerPage.getByText('Tasks stay in this browser profile', { exact: false }).isVisible()), 'signed-in menu hides the local-storage note');
await ownerPage.getByLabel('Backup JSON file').setInputFiles(file);
await ownerPage.getByRole('button', { name: 'Upload or replace backup' }).click();
await until(() => status(ownerPage, 'Backup saved on Holm.').isVisible(), 'member uploads an actual JSON export');

const ownerId = await memberAt(ownerPage);
const otherId = await memberAt(otherPage);
ok((await backup(guest, ownerId)).status() === 401, 'guest cannot download a private backup');
ok((await backup(otherPage, ownerId)).status() === 403, 'stale member header cannot read another account’s backup');
ok((await backup(otherPage, otherId)).status() === 404, 'a second member has no backup of their own');
ok((await backup(ownerPage, ownerId, { method: 'DELETE', headers: { Origin: 'https://example.invalid' } })).status() === 403, 'cross-origin writes are rejected');

const restored = await visitor(app, owner.session);
await restored.goto(at(app, settings));
await menu(restored).click();
const downloading = restored.waitForEvent('download');
await restored.getByRole('button', { name: 'Download backup' }).click();
const copy = await (await downloading).path();
ok((await readFile(copy)).equals(bytes), 'a fresh browser can download an exact copy');
await restored.getByRole('button', { name: 'Close Holm account' }).click();
await restored.locator('file-imex input#file').setInputFiles(copy);
await until(() => taskRow(restored).isVisible(), 'upstream import restores the task in a fresh browser');

await menu(restored).click();
restored.once('dialog', (confirm) => confirm.accept());
await restored.getByRole('button', { name: 'Delete backup' }).click();
await until(() => status(restored, 'Backup removed from Holm.').isVisible(), 'member can delete their stored copy');
ok((await backup(restored, ownerId)).status() === 404, 'deleted copy is no longer accessible');
await restored.getByRole('button', { name: 'Sign out' }).click();
await until(() => restored.getByRole('button', { name: 'Holm sign-in' }).isVisible(), 'Holm sign-out returns to guest mode');
await until(() => taskRow(restored).isVisible(), 'sign-out does not clear the local workspace');
await finish();
