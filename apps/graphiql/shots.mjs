// Run after: HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs graphiql --stay
import { at, visitor, people, until, finish } from '../../scripts/browser.mjs';

const app = 'graphiql';
const [,, member] = people(app);
const page = await visitor(app, member.session);
await page.goto(at(app));
await page.locator('.graphiql-top-bar').getByText('ReadingRoom', { exact: true }).waitFor();
await page.getByRole('button', { name: 'Run operation', exact: true }).click();
await until(async () => /Juniper\s+Lake/.test(await page.locator('.graphiql-response-pane').innerText()), 'the demo results are visible');
await page.getByRole('button', { name: 'Save operation', exact: true }).click();
const dialog = page.getByRole('dialog', { name: 'Save to collection' });
await dialog.getByLabel('Operation name').fill('Read the catalogue');
if (await dialog.getByLabel('Collection name').isVisible()) {
  await dialog.getByLabel('Collection name').fill('Reading Room');
}
await dialog.getByRole('button', { name: 'Save', exact: true }).click();
await dialog.waitFor({ state: 'hidden' });
await page.getByRole('button', { name: 'Show Collections', exact: true }).click();
await page.getByText('Read the catalogue', { exact: true }).first().waitFor();
await page.getByRole('button', { name: `Account: ${member.name}`, exact: true }).click();
await page.getByRole('region', { name: 'Account and collections' }).getByText('Collections synced').waitFor();
await page.mouse.move(1150, 750);
await page.screenshot({ path: new URL('listing/editor.png', import.meta.url).pathname });
await finish();
