import { finish, ok, people, until, visitor } from '../../../scripts/browser.mjs';
import {
  add, app, chooseHolm, clearFixture, enterKey, installPutBarrier, item, memberId,
  open, primaryResponse, readPrimary, submitKey, sync, view,
} from './support/sync.mjs';

const [, member, stranger] = people(app);
const [a, b, other, guest] = await Promise.all([view(member), view(member), view(stranger), visitor(app)]);
await clearFixture(a);
const barrier = await installPutBarrier([a, b]);
await Promise.all([open(a), open(b)]);
const today = a.locator('work-view .add-more-or-finish');
await until(() => today.getByText(/^Today shows what you plan to do today/).isVisible(), 'classic empty-Today hint is visible');
ok(await today.locator('img[src$="horizon.svg"]').count() === 1, 'classic empty-Today illustration is used');
await today.getByRole('button', { name: 'Add more', exact: true }).click();
const seed = 'Map the north trail';
await add(a, seed);
const signedIn = await memberId(a);
const encryption = await chooseHolm(a, { advanced: true });
await encryption.getByRole('button', { name: 'Cancel', exact: true }).click();
await encryption.locator('.e2e-setup-encrypt-password').waitFor({ state: 'hidden' });
ok((await readPrimary(a, signedIn)).status() === 404, 'cancelling mandatory encryption does not upload anything');
// The configuration dialog stays open after a cancelled encryption dialog.
await a.getByRole('button', { name: /Save & Enable Sync/i }).click();
const setup = a.locator('mat-dialog-container').last();
await enterKey(setup);
const initial = primaryResponse(a, 'PUT');
await submitKey(setup);
await initial;
const primary = await (await readPrimary(a, signedIn)).json();
ok(/^pf_C?E\d+(?:\.\d+)?__/.test(primary.dataStr) && !primary.dataStr.includes(seed), 'the app stores encrypted data, not a task title');
ok((await readPrimary(guest, signedIn)).status() === 401, 'signed-out browser cannot access sync files');
ok((await readPrimary(other, signedIn)).status() === 403, 'a stale member ID cannot read or redirect a different session');
const config = await chooseHolm(b);
await enterKey(config);
const downloaded = primaryResponse(b, 'GET');
await submitKey(config);
await downloaded;
await until(() => item(b, seed).isVisible(), 'a fresh browser pulls the first task from Holm');

const followup = 'Check the trail markers';
const updated = primaryResponse(b, 'PUT');
await add(b, followup);
await sync(b);
await updated;
await a.reload();
await until(() => item(a, followup).isVisible(), 'opening an already configured browser pulls changes automatically');

// Establish a shared base, then hold the two real PUTs until both clients have read it.
const titles = ['Survey the bridge', 'Record the campsite'];
await Promise.all([a.context().setOffline(true), b.context().setOffline(true)]);
await Promise.all([add(a, titles[0]), add(b, titles[1])]);
await barrier.arm();
const { winner } = await barrier.race(async () => {
  await Promise.all([a.context().setOffline(false), b.context().setOffline(false)]);
  await Promise.all([sync(a), sync(b)]);
});
const pages = [a, b];
const loser = pages[1 - winner];
const retryUpload = primaryResponse(loser, 'PUT');
await sync(loser);
await until(() => item(loser, titles[winner]).isVisible(), 'the losing browser pulls the winning edit');
await retryUpload;
await sync(pages[winner]);
await until(() => item(pages[winner], titles[1 - winner]).isVisible(), 'the losing edit is not overwritten');
await Promise.all(pages.map((p) => p.reload()));
for (const page of pages) {
  for (const title of titles) await item(page, title).waitFor();
}
ok(true, 'both offline edits persist in both profiles after reload');

const older = 'Map the north trail — first edit';
const newer = 'Map the north trail — second edit';
await Promise.all(pages.map((p) => p.context().setOffline(true)));
async function rename(page, next) {
  await item(page, seed).click();
  const editor = page.locator('task task-title textarea').filter({ visible: true });
  await editor.fill(next);
  await editor.press('Tab');
  await item(page, next).waitFor();
}
await rename(a, older);
await rename(b, newer);
for (const page of pages) {
  const write = primaryResponse(page, 'PUT');
  await page.context().setOffline(false);
  await sync(page);
  await write;
}
await sync(a);
await until(() => item(a, newer).isVisible(), 'the later offline title wins when both devices rename the same task');
ok(await item(b, newer).isVisible() && !(await item(a, older).count()), 'both devices show the winning title without duplicating the task');
await finish();
