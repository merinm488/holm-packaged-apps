// Run with a disposable OmniTools node left up by scripts/try.mjs --stay.
import { at, visitor, people, until, finish } from '../../scripts/browser.mjs';

const app = 'omni-tools';
const [,, member] = people(app);
const page = await visitor(app, member.session);
await page.goto(at(app, '/json/prettify'));
const editor = page.locator('.monaco-editor .view-lines').first();
await editor.click();
await page.keyboard.insertText('{"observatory":"Juniper Ridge","targets":["Moon","Saturn"],"night":4}');
await until(async () => (await page.locator('.monaco-editor .view-lines').nth(1).innerText()).includes('Saturn'), 'sample JSON is formatted');
await page.getByRole('button', { name: 'Holm account' }).click();
await page.getByRole('menuitem', { name: 'Sign out' }).waitFor();
await page.mouse.move(1200, 740);
await page.screenshot({ path: new URL('listing/editor.png', import.meta.url).pathname });
await finish();
