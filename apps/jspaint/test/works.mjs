import { readFile } from 'node:fs/promises'
import { at, visitor, people, ok, until, finish } from '../../../scripts/browser.mjs'

const app = 'jspaint'
const [asha, ben] = people(app)
const owner = await visitor(app, asha.session)
const other = await visitor(app, ben.session)
const guest = await visitor(app)
// Use Paint's standard HTML file picker and download fallback so Chromium can exercise device files.
for (const page of [owner, guest]) {
  await page.addInitScript(() => {
    for (const key of ['showSaveFilePicker', 'showOpenFilePicker']) {
      Object.defineProperty(window, key, { value: undefined })
    }
  })
}
const name = 'Hill sketch.png'
const canvas = (page) => page.locator('canvas.main-canvas')
const pixels = (page) => canvas(page).evaluate(el => el.toDataURL())
const waitForImage = (page, expected, note) => until(async () => await pixels(page) === expected, note)
const status = (page, path) => page.evaluate(async path => (await fetch(path)).status, path)
const pngData = (page, path) => page.evaluate(async path => {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`PNG returned ${res.status}`)
  const bytes = new Uint8Array(await res.arrayBuffer())
  return btoa(String.fromCharCode(...bytes))
}, path)
const decodedPng = (page, base64) => page.evaluate(async base64 => {
  const png = await createImageBitmap(new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], { type: 'image/png' }))
  const canvas = document.createElement('canvas')
  canvas.width = png.width
  canvas.height = png.height
  canvas.getContext('2d').drawImage(png, 0, 0)
  png.close()
  return canvas.toDataURL()
}, base64)

await owner.goto(at(app))
const avatar = owner.getByRole('button', { name: 'Holm account: Asha' })
await avatar.waitFor()
const blank = await pixels(owner)
const area = await canvas(owner).boundingBox()
await owner.mouse.move(area.x + 20, area.y + 30)
await owner.mouse.down()
await owner.mouse.move(area.x + 40, area.y + 60, { steps: 10 })
await owner.mouse.move(area.x + 90, area.y + 15, { steps: 15 })
await owner.mouse.up()
const marked = await pixels(owner)
ok(marked !== blank, 'the pencil changes the canvas')
await waitForImage(owner, marked, 'drawing is visible')
await owner.keyboard.press('Control+z')
await waitForImage(owner, blank, 'undo restores the blank canvas')
await owner.keyboard.press('Control+y')
await waitForImage(owner, marked, 'redo restores the pencil drawing')

await owner.keyboard.press('Control+s')
await owner.locator('.save-as input.file-name').fill(name)
const [saved] = await Promise.all([
  owner.waitForResponse(res => new URL(res.url()).pathname === '/api/drawings' && res.request().method() === 'POST'),
  owner.getByRole('button', { name: 'Save', exact: true }).click(),
])
ok(saved.status() === 201, 'Save creates a server snapshot')
const drawing = await owner.evaluate(async () => (await (await fetch('/api/drawings', { signal: AbortSignal.timeout(5000) })).json()).drawings[0])
ok(drawing?.name === name, 'the snapshot appears first in the owner’s library')
const drawingPath = '/api/drawings/' + drawing.id
const png = Buffer.from(await pngData(owner, drawingPath), 'base64')
ok(await decodedPng(owner, png.toString('base64')) === marked, 'the saved PNG matches the pixels on the canvas')
await until(() => owner.title().then(title => title.startsWith(name + ' - ')), 'saved name appears in the title')
await until(() => owner.evaluate(expected => {
  const session = location.hash.match(/^#local:(.+)$/)?.[1]
  return !!session && JSON.parse(localStorage.getItem('image#' + session)) === expected
}, marked), 'the browser writes its local recovery copy')

await owner.reload()
await avatar.waitFor()
await waitForImage(owner, marked, 'local recovery restores the canvas after a reload')
await owner.goto(at(app))
await avatar.waitFor()
await waitForImage(owner, blank, 'a fresh drawing starts blank')
await owner.keyboard.press('Control+o')
await owner.getByLabel('Saved drawings: ' + name).waitFor()
await owner.getByRole('button', { name: 'Open', exact: true }).click()
await waitForImage(owner, marked, 'the owner reopens the PNG from the library')

await other.goto(at(app))
await other.getByRole('button', { name: 'Holm account: Ben' }).waitFor()
await other.keyboard.press('Control+o')
await other.getByText('No drawings saved on this server yet.').waitFor()
ok(await status(other, drawingPath) === 404, 'another member cannot access the exact PNG address')

await guest.goto(at(app))
const signIn = guest.getByRole('button', { name: 'Sign in', exact: true })
await until(() => signIn.isEnabled(), 'signed-out editor is available')
ok(await status(guest, '/api/drawings') === 401, 'signed-out visitors cannot list drawings')
ok(await status(guest, drawingPath) === 401, 'signed-out visitors cannot fetch drawings')
const [file] = await Promise.all([guest.waitForEvent('filechooser'), guest.keyboard.press('Control+o')])
await file.setFiles({ name, mimeType: 'image/png', buffer: png })
await waitForImage(guest, marked, 'a signed-out visitor can open the same drawing from their device')
await guest.keyboard.press('Control+s')
await guest.locator('.save-as input.file-name').fill(name)
const [download] = await Promise.all([
  guest.waitForEvent('download'), guest.getByRole('button', { name: 'Save', exact: true }).click(),
])
ok(download.suggestedFilename() === name && await decodedPng(guest, (await readFile(await download.path())).toString('base64')) === marked, 'signed-out Save downloads the correct PNG')
await signIn.click()
await guest.waitForURL(url => url.pathname === '/auth/login')
ok(true, 'the sign-in button opens Holm sign-in')

await avatar.click()
await owner.getByRole('button', { name: 'Sign out', exact: true }).click()
await until(() => owner.getByRole('button', { name: 'Sign in', exact: true }).isEnabled(), 'sign-out returns to device mode')
await waitForImage(owner, marked, 'sign-out leaves the current canvas intact')
ok(await status(owner, drawingPath) === 401, 'sign-out ends access to server storage')
await finish()
