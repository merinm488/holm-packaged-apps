import { at, visitor, people, until, ok, finish } from '../../../scripts/browser.mjs';

const app = 'omni-tools';
const textTool = '/string/reverse';
const jsonTool = '/json/prettify';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const account = (page) => button(page, 'Holm account');
const link = (page, name) => page.getByRole('menuitem', { name, exact: true });
const favorites = (page, id) => page.evaluate(async (accountId) => {
  const response = await fetch('/api/favorites', { headers: { 'X-Omni-Account': accountId } });
  return { status: response.status, body: await response.json() };
}, id);

const guest = await visitor(app);
await guest.goto(at(app, textTool));
await guest.getByTestId('text-input').fill('Juniper');
await until(async () => (await guest.getByTestId('text-result').inputValue()) === 'repinuJ', 'guest can reverse text');
await button(guest, 'Add to favorites').click();
await guest.reload();
await button(guest, 'Remove from favorites').waitFor();
await account(guest).click();
const login = new URL(await link(guest, 'Sign in').getAttribute('href'), at(app));
ok(login.origin === new URL(at(app)).origin && login.pathname === '/auth/login', 'sign-in link goes to Holm on the app host');
ok((await favorites(guest, '')).status === 401, 'anonymous visitor cannot read account favorites');

const [asha, ben] = people(app);
await guest.context().addCookies([{ name: 'holm_session', value: asha.session, url: at(app) }]);
await guest.goto(at(app, textTool));
await account(guest).click();
await link(guest, 'Sign out').waitFor();
await guest.keyboard.press('Escape');
await account(guest).locator('img').waitFor();
await until(async () => account(guest).locator('img').evaluate((img) => img.complete && img.naturalWidth > 0), 'signed-in avatar is displayed');
const avatar = new URL(await account(guest).locator('img').getAttribute('src'), at(app));
ok(avatar.origin === new URL(at(app)).origin, 'avatar is served on the app host');
await button(guest, 'Add to favorites').waitFor();
ok(true, 'signing in does not import the guest favorite');

await guest.goto(at(app, jsonTool));
const editor = guest.locator('.monaco-editor').first();
await editor.waitFor();
await editor.locator('.view-lines').click();
await guest.keyboard.insertText('{"observatory":"Juniper Ridge","night":4}');
await until(async () => (await guest.locator('.monaco-editor .view-lines').nth(1).innerText()).replace(/\u00a0/g, ' ').includes('\n  "observatory": "Juniper Ridge"'), 'local Monaco formats JSON');
await button(guest, 'Add to favorites').click();
const id = await guest.evaluate(async () => (await (await fetch('/api/session')).json()).member.id);
await until(async () => (await favorites(guest, id)).body.paths?.includes('json/prettify'), 'account favorite is stored');

const sameAccount = await visitor(app, asha.session);
await sameAccount.goto(at(app, jsonTool));
await button(sameAccount, 'Remove from favorites').waitFor();
ok(true, 'favorite appears in a separate browser profile for the same member');
const otherAccount = await visitor(app, ben.session);
await otherAccount.goto(at(app, jsonTool));
const otherID = await otherAccount.evaluate(async () => (await (await fetch('/api/session')).json()).member.id);
ok((await favorites(otherAccount, id)).status === 403, 'another user cannot read favorites by supplying a member ID');
ok((await favorites(otherAccount, otherID)).body.paths.length === 0, 'the other member has independent favorites');
await button(sameAccount, 'Remove from favorites').click();
await until(async () => (await favorites(guest, id)).body.paths?.length === 0, 'favorite removal persists');
await button(guest, 'Add to favorites').waitFor();
ok(true, 'a second profile refreshes the changed favorite without reload');

await account(guest).click();
await Promise.all([guest.waitForEvent('load'), link(guest, 'Sign out').click()]);
await account(guest).click();
await link(guest, 'Sign in').waitFor();
await guest.goto(at(app, textTool));
await button(guest, 'Remove from favorites').waitFor();
ok(true, 'signing out restores guest favorites');
await finish();
