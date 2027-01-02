import { at, finish, ok, people, until, visitor } from '../../../scripts/browser.mjs';

const app = 'jsoncrack';
const [,, member] = people(app);
const page = await visitor(app, member.session);
await page.goto(at(app, '/editor'));
const root = page.locator('html');
const appearance = dialog => dialog.evaluate(node => {
  const style = getComputedStyle(node);
  return { background: style.backgroundColor, radius: style.borderRadius, shadow: style.boxShadow, font: style.fontFamily };
});
async function fileItem(name) {
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
}

await until(() => page.getByRole('button', { name: 'Holm account' }).isEnabled(), 'the editor has finished checking the local session');
const backgrounds = new Set();
for (const scheme of ['light', 'dark']) {
  if (await root.getAttribute('data-mantine-color-scheme') !== scheme) {
    // Upstream gives its theme toggle the same title as the adjacent fullscreen button.
    await page.getByTitle('Fullscreen', { exact: true }).first().click();
    await until(async () => (await root.getAttribute('data-mantine-color-scheme')) === scheme, `the editor switched to ${scheme} mode`);
  }

  await fileItem('Import');
  const importModal = page.getByRole('dialog', { name: 'Import File' });
  await importModal.waitFor();
  const native = await appearance(importModal);
  await page.keyboard.press('Escape');
  await importModal.waitFor({ state: 'hidden' });

  await fileItem('Save to Holm');
  const saveModal = page.getByRole('dialog', { name: 'Save to Holm' });
  await saveModal.waitFor();
  const holm = await appearance(saveModal);
  ok(!(await saveModal.getByText(/save this draft to your private library|future edits/i).count()), 'the save form has no extra explanatory copy');
  backgrounds.add(holm.background);
  ok(JSON.stringify(holm) === JSON.stringify(native), `Save to Holm uses the same modal surface as Import in ${scheme} mode`);
  const input = saveModal.getByRole('textbox', { name: 'Document name' });
  await until(() => input.evaluate(el => document.activeElement === el), `the document name gets focus in ${scheme} mode`);
  await input.fill('   ');
  ok(await saveModal.getByRole('button', { name: 'Save to Holm', exact: true }).isDisabled(), 'a blank name cannot be saved');
  await input.fill('Sample API response');
  ok(await saveModal.getByRole('button', { name: 'Save to Holm', exact: true }).isEnabled(), 'a name enables the primary action');
  if (scheme === 'dark' && process.env.JSONCRACK_SAVE_SCREENSHOT)
    await page.screenshot({ path: process.env.JSONCRACK_SAVE_SCREENSHOT, animations: 'disabled' });
  await saveModal.getByRole('button', { name: 'Cancel', exact: true }).click();
  await saveModal.waitFor({ state: 'hidden' });
}

ok(backgrounds.size === 2, 'the save modal follows the editor theme instead of using a fixed light background');
const { documents } = await (await page.request.get(at(app, '/api/documents'))).json();
ok(!documents.length, 'cancelling the save modal does not create a document');
await finish();
