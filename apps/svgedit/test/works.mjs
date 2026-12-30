import { readFile } from 'node:fs/promises'
import { at, visitor, people, ok, until, finish } from '../../../scripts/browser.mjs'

const app = 'svgedit'
const [asha, ben] = people(app)
const owner = await visitor(app, asha.session)
const second = await visitor(app, asha.session)
const other = await visitor(app, ben.session)
const guest = await visitor(app)
const avatar = page => page.locator('#holm-avatar')
const action = (page, name) => page.locator('#holm-library').getByRole('button', { name, exact: true })
const list = page => page.getByLabel('Saved drawings')
const name = page => page.getByRole('textbox', { name: 'Drawing name', exact: true })
const artwork = page => page.evaluate(() => window.svgEditor.svgCanvas.getSvgString())
const status = (page, path) => page.evaluate(async path => (await fetch(path)).status, path)
const accountMenu = async (page, member) => {
  await page.goto(at(app))
  await page.locator(`[aria-label="Account menu: ${member}"]`).waitFor()
  await avatar(page).click()
}
const choose = async (page, title) => {
  await list(page).selectOption({ label: title })
  await action(page, 'Open').click()
  await until(() => name(page).inputValue().then(value => value === title), `opens ${title}`)
}
const draw = async (page, tool, x, y) => {
  const area = await page.locator('#workarea').boundingBox()
  await page.mouse.click(area.x + x, area.y + y)
  await page.keyboard.press(tool)
  await page.mouse.move(area.x + x, area.y + y)
  await page.mouse.down()
  await page.mouse.move(area.x + x + 100, area.y + y + 70, { steps: 6 })
  await page.mouse.up()
}

await accountMenu(owner, 'Asha')
await owner.locator('#holm-picture:not([hidden])').waitFor({ state: 'visible' })
ok((await owner.getByRole('link', { name: 'Account', exact: true }).getAttribute('href')).startsWith('/auth/account'), 'avatar menu links to the Holm account')
await avatar(owner).press('Escape')
await draw(owner, 'r', 430, 250)
await until(async () => {
  const svg = await artwork(owner)
  return /<rect\b/.test(svg) && !/<animate\b/.test(svg)
}, 'rectangle tool adds vector geometry')
const original = await artwork(owner)
await avatar(owner).click()
await name(owner).fill('Hill trail')
await action(owner, 'Save').click()
await owner.getByText('Saved Hill trail.', { exact: true }).waitFor()
const drawingId = await list(owner).inputValue()
const drawingPath = '/api/drawings/' + drawingId
const read = (page, path) => page.evaluate(async path => {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`Drawing returned ${response.status}`)
  return response.json()
}, path)
ok((await read(owner, drawingPath)).svg === original, 'the private library stores the actual SVG')

await accountMenu(second, 'Asha')
await choose(second, 'Hill trail')
await until(async () => /<rect\b/.test(await artwork(second)), 'another tab for the owner restores the vector shape')
await avatar(second).press('Escape')
await draw(second, 'e', 590, 315)
await until(async () => /<ellipse\b/.test(await artwork(second)), 'ellipse tool adds a second shape')
await avatar(second).click()
await name(second).fill('Hill trail updated')
await action(second, 'Save').click()
await second.getByText('Saved Hill trail updated.', { exact: true }).waitFor()
await action(owner, 'Save').click()
await owner.getByText('This drawing changed elsewhere.', { exact: false }).waitFor()
await name(owner).fill('Hill trail copy')
await action(owner, 'Save a copy').click()
await owner.getByText('Saved Hill trail copy.', { exact: true }).waitFor()
const copyId = await list(owner).inputValue()
ok(copyId !== drawingId, 'Save a copy gets its own id')
const updated = await read(owner, drawingPath)
ok(updated.revision === 2 && updated.name === 'Hill trail updated' && /<ellipse\b/.test(updated.svg), 'the stale save did not overwrite the newer SVG')
ok((await read(owner, '/api/drawings/' + copyId)).svg === original, 'the independent copy contains the older canvas')
const oversized = await owner.evaluate(async () => (await fetch('/api/drawings', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Too large', svg: '<svg>' + 'x'.repeat(256 * 1024) + '</svg>' })
})).status)
ok(oversized === 413, 'the private library rejects a drawing over 256 KiB')

await accountMenu(other, 'Ben')
await other.getByRole('option', { name: 'No saved drawings' }).waitFor({ state: 'attached' })
ok(await status(other, drawingPath) === 404, 'another member cannot read a known drawing id')
const otherWrite = await other.evaluate(async ({ path, svg }) => (await fetch(path, {
  method: 'PUT', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Not mine', svg, revision: 2 })
})).status, { path: drawingPath, svg: original })
ok(otherWrite === 404, 'another member cannot overwrite a known drawing id')

// Use the stock browser fallback so Playwright can exercise device files.
await guest.addInitScript(() => {
  for (const key of ['showOpenFilePicker', 'showSaveFilePicker']) delete window[key]
})
await guest.goto(at(app, '/?url=https://example.invalid/unwanted.svg'))
await avatar(guest).click()
const login = guest.getByRole('link', { name: 'Sign in', exact: true })
await login.waitFor()
ok(await status(guest, '/api/drawings') === 401 && await status(guest, drawingPath) === 401, 'signed-out visitors cannot list or read drawings')
await avatar(guest).press('Escape')
const main = guest.locator('#main_button')
await main.click()
const [file] = await Promise.all([guest.waitForEvent('filechooser'), guest.locator('#tool_open').click()])
await file.setFiles({ name: 'Hill trail.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(updated.svg) })
await until(async () => /<ellipse\b/.test(await artwork(guest)), 'the stock Open action loads an SVG from the device')
await main.click()
const [download] = await Promise.all([guest.waitForEvent('download'), guest.locator('#tool_save_as').click()])
const exported = await readFile(await download.path(), 'utf8')
ok(download.suggestedFilename().endsWith('.svg') && /<ellipse\b/.test(exported), 'stock Save As downloads the edited SVG without signing in')
await avatar(guest).click()
guest.once('dialog', dialog => dialog.accept())
await login.click()
await guest.waitForURL(url => url.pathname === '/auth/login')
ok(true, 'Sign in opens the Holm sign-in page')

await action(owner, 'Sign out').click()
await until(async () => (await avatar(owner).getAttribute('aria-label')) === 'Account menu', 'sign-out returns the editor to guest mode')
await avatar(owner).click()
await owner.getByRole('link', { name: 'Sign in', exact: true }).waitFor()
ok(await status(owner, drawingPath) === 401, 'sign-out ends access to the private library')
ok(!/<rect\b/.test(await artwork(owner)), 'the guest editor does not restore a private canvas from browser storage')
await finish()
