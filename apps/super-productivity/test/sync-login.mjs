import { at, finish, ok, until, visitor } from '../../../scripts/browser.mjs';
import { app, memberId, open, readPrimary, sync } from './support/sync.mjs';

const page = await visitor(app);
await open(page);
await sync(page);
await page.getByRole('button', { name: /Use WebDAV, Dropbox or a folder/i }).click();
await page.locator('formly-field-mat-select mat-select').first().click();
await page.getByRole('option', { name: 'Holm', exact: true }).click();
await page.getByRole('button', { name: 'Sign in to Holm', exact: true }).click();
await page.waitForURL((url) => url.pathname === '/auth/login');
const redirect = new URL(page.url()).searchParams.get('redirect');
const next = new URL(redirect, at(app));
ok(next.origin === new URL(at(app)).origin && next.searchParams.get('ngsw-bypass') === '1', 'login returns to this app with the service worker bypassed');

// Complete the real development login with a made-up user on the disposable node.
await page.goto(at(app, '/auth/dev/login?' + new URLSearchParams({ redirect })));
const form = page.locator('form.dev-login-form');
await form.locator('[name="first_name"]').fill('Sync');
await form.locator('[name="last_name"]').fill('Tester');
await form.locator('[name="email"]').fill('resume-sync@test.local');
await form.locator('button[type="submit"]').click();
await until(() => page.locator('dialog-sync-cfg formly-field-mat-select mat-select').first().textContent().then((t) => t?.trim() === 'Holm'), 'Configure Sync reopens after sign-in with Holm selected');
ok(!!(await memberId(page)), 'the returning browser has a signed-in Holm session');
ok((await readPrimary(page)).status() === 404, 'resuming setup does not enable sync or upload anything');
ok(!new URL(page.url()).searchParams.has('sp-holm-sync'), 'the one-time setup marker is cleared');
await finish();
