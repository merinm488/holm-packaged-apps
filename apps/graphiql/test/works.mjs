import { at, visitor, people, until, ok, finish } from '../../../scripts/browser.mjs';

const app = 'graphiql';
const [asha, ben] = people(app);
const [guest, owner, stale, other] = await Promise.all([
  visitor(app), visitor(app, asha.session), visitor(app, asha.session), visitor(app, ben.session),
]);
const avatar = (page, name) => page.getByRole('button', { name: name ? `Account: ${name}` : 'Account menu', exact: true });
const saveButton = page => page.getByRole('button', { name: 'Save operation', exact: true });
const collectionsButton = page => page.getByRole('button', { name: 'Show Collections', exact: true });
const collectionName = 'Reading Room';
const itemName = 'Read the catalogue';

async function save(page, operation, collection) {
  await saveButton(page).click();
  const dialog = page.getByRole('dialog', { name: 'Save to collection' });
  await dialog.getByLabel('Operation name').fill(operation);
  await dialog.getByLabel('Collection name').fill(collection);
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  return dialog;
}

await Promise.all([guest, owner, stale, other].map(page => page.goto(at(app))));
await guest.locator('.graphiql-top-bar').getByText('ReadingRoom', { exact: true }).waitFor();
await guest.getByRole('button', { name: 'Run operation', exact: true }).click();
await until(async () => /Juniper\s+Lake/.test(await guest.locator('.graphiql-response-pane').innerText()), 'the demo executes a query and displays sample data');
await until(() => guest.workers().some(worker => /\/assets\/graphql\.worker-/.test(new URL(worker.url()).pathname)), 'Monaco starts its locally bundled GraphQL worker');
await guest.getByRole('button', { name: 'Show Documentation Explorer' }).click();
await until(() => guest.getByText('Book', { exact: true }).isVisible(), 'the schema explorer reads the local schema');
await avatar(guest).click();
ok((await guest.getByRole('link', { name: 'Sign in' }).getAttribute('href')).startsWith('/auth/login'), 'the guest avatar links to Holm sign-in');
await avatar(guest).press('Escape');
const guestSave = await save(guest, 'Guest reading list', 'Guest collection');
await guestSave.waitFor({ state: 'hidden' });
await guest.reload();
await collectionsButton(guest).click();
await until(() => guest.getByText('Guest collection', { exact: true }).isVisible(), 'guest Collections survive reload in the same browser');
ok((await guest.request.get(at(app, '/api/collections'))).status() === 401, 'signed-out visitors cannot read synced Collections');

await until(() => avatar(owner, asha.name).locator('img').evaluate(image => image.complete && image.naturalWidth > 0 && new URL(image.src).origin === location.origin), 'Holm avatar loads from this app origin');
await avatar(owner, asha.name).click();
ok((await owner.getByRole('link', { name: 'Account', exact: true }).getAttribute('href')).startsWith('/auth/account'), 'the member avatar links to the Holm account');
await avatar(owner, asha.name).press('Escape');
await saveButton(stale).waitFor({ state: 'visible' });
const ownerSave = await save(owner, itemName, collectionName);
await ownerSave.waitFor({ state: 'hidden' });
await until(() => owner.locator('.workspace-account [role="status"]').textContent().then(status => status === 'Collections synced'), 'the private save syncs to Holm');
const getSession = async page => (await (await page.request.get(at(app, '/api/session'))).json()).member.id;
const ownerId = await getSession(owner);
const getCollections = page => page.request.get(at(app, '/api/collections'), { headers: { 'X-Workspace-Account': ownerId } });
ok((await getCollections(other)).status() === 403, 'another member cannot use the owner’s ID to read their snapshot');
const snapshot = await (await getCollections(owner)).json();
snapshot.collections[0].items[0].headers = '{"X-Example":"not a secret"}';
const denied = await owner.request.put(at(app, '/api/collections'), {
  headers: { Origin: new URL(at(app)).origin }, data: { ...snapshot, account: ownerId },
});
ok(denied.status() === 400 && /Remove request headers/.test((await denied.json()).error), 'member storage rejects non-empty request headers');

await save(stale, 'Competing edit', 'Stale collection');
await until(() => stale.getByText(/Save failed: Collections changed in another session/).isVisible(), 'a stale save is rejected instead of replacing the newer snapshot');
await stale.reload();
await collectionsButton(stale).click();
await until(() => stale.getByText(collectionName, { exact: true }).isVisible(), 'a second session for the same member loads the saved collection');
await until(() => stale.getByText(itemName, { exact: true }).isVisible(), 'the saved operation is in the collection');
ok(!await stale.getByText('Stale collection', { exact: true }).count(), 'the stale collection was not written');

await other.reload();
await collectionsButton(other).click();
await until(() => other.getByText(/No collections yet/).isVisible(), 'another member sees an empty collection list');
ok(!await other.getByText(collectionName, { exact: true }).count(), 'another member cannot see the saved collection');

await avatar(owner, asha.name).click();
await owner.getByRole('button', { name: 'Sign out' }).click();
await until(() => avatar(owner).isVisible(), 'sign-out returns to the guest editor');
ok((await owner.request.get(at(app, '/api/collections'))).status() === 401, 'sign-out clears access to private Collections');
await finish();
