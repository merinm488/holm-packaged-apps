// Run with a disposable Super Productivity node left up by scripts/try.mjs --stay.
import { at, finish, people, until, visitor } from '../../scripts/browser.mjs';

const app = 'super-productivity';
const page = await visitor(app, people(app)[2].session);
await page.goto(at(app));
for (const title of ['Draft the trail map', 'Pack a field notebook', 'Check the weather forecast']) {
  await page.locator('main-header .tour-addBtn').click();
  const input = page.locator('add-task-bar textarea.main-input').filter({ visible: true });
  await input.fill(title);
  await input.press('Enter');
  await until(() => page.locator('task').getByText(title, { exact: true }).isVisible(), `sample task: ${title}`);
  if (await input.isVisible()) await page.keyboard.press('Escape');
}
await until(() => page.locator('.holm-account-trigger img').evaluate((img) => img.complete && img.naturalWidth > 0), 'sample avatar is visible');
await page.mouse.move(1120, 680);
await page.screenshot({ path: new URL('listing/planner.png', import.meta.url).pathname, animations: 'disabled' });
await finish();
