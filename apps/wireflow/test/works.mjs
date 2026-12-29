import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { at, finish, ok, people, until, visitor } from '../../../scripts/browser.mjs'

const app = 'wireflow'
const home = at(app, '/app')
const api = '/api/wireflow'
const title = 'Sample checkout flow'
const [, ben] = people(app)
const a = await visitor(app)
const b = await visitor(app)
const c = await visitor(app, ben.session)
const account = (p) => p.getByRole('button', { name: 'Account menu' })
const menu = (p, name) => p.getByRole('menuitem', { name, exact: true })
const cards = (p) => p.locator('.react-flow__node')
const tiles = (p) => p.locator('aside button[draggable="true"]:has(img)')
const dialog = (p) => p.getByRole('dialog', { name: 'Save' })
const local = (p) => p.evaluate(() => localStorage.getItem('wireflow-flow-v1'))
const session = async (p) => (await p.request.get(at(app, api + '/session'))).json()
const uploads = []
for (const p of [a, b, c]) {
  p.on('request', (req) => {
    if (req.url().startsWith(at(app, api)) && !['GET', 'HEAD'].includes(req.method())) uploads.push(req)
  })
}
const openCopies = async (p) => {
  await account(p).click()
  await menu(p, 'Save').click()
  await dialog(p).waitFor()
}
const contents = async (p, member) => {
  const response = await p.request.get(at(app, api + '/copies'), { headers: { 'X-Wireflow-Member': member } })
  assert.equal(response.status(), 200, await response.text())
  return (await response.json()).copies
}

await a.goto(home)
await account(a).click()
await menu(a, 'Sign in').waitFor()
await menu(a, 'Save').click()
await dialog(a).getByRole('link', { name: 'Sign in' }).waitFor()
await dialog(a).getByRole('button', { name: 'Close' }).click()
await tiles(a).nth(0).click()
await tiles(a).nth(30).click()
await until(async () => (await cards(a).count()) === 2, 'two cards created without an account')
const [source, destination] = await cards(a).all()
await source.locator('.react-flow__handle-bottom').hover()
await a.mouse.down()
const target = await destination.locator('.react-flow__handle-top').boundingBox()
await a.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 15 })
await a.mouse.up()
await source.locator('.flow-node-header button').dblclick()
await a.getByRole('textbox', { name: 'Card header' }).fill('Start checkout')
await a.keyboard.press('Enter')
await until(async () => JSON.parse(await local(a))?.edges.length === 1, 'connected cards autosaved in this browser')
const before = await local(a)
const download = a.waitForEvent('download')
await a.getByRole('button', { name: 'Export JSON', exact: true }).first().click()
const file = await download
const avatarBounds = await account(a).boundingBox()
const exportBounds = await a.getByRole('button', { name: 'Export JSON', exact: true }).first().boundingBox()
ok(avatarBounds.x >= exportBounds.x + exportBounds.width, 'avatar is directly to the right of Export JSON')
assert.equal(file.suggestedFilename(), 'wireflow.json')
const exported = JSON.parse(await readFile(await file.path(), 'utf8'))
assert.equal(exported.format, 'wireflow')
assert.equal(exported.diagram.nodes.length, 2)
assert.equal(exported.diagram.edges.length, 1)
assert(exported.diagram.nodes.some((node) => node.data.headerText === 'Start checkout'))
ok(true, 'JSON export contains the two cards, their connection, and the edited label')
await until(() => a.evaluate(() => !!navigator.serviceWorker.controller), 'offline editor worker took control')
await a.context().setOffline(true)
try {
  await a.reload()
  await a.getByText('Start checkout', { exact: true }).waitFor()
  ok(await local(a) === before, 'offline reload restores the browser draft')
} finally {
  await a.context().setOffline(false)
}
ok(uploads.length === 0, 'anonymous editing and export did not upload a diagram')

async function signIn(page) {
  await account(page).click()
  await menu(page, 'Sign in').click()
  await page.waitForURL((url) => url.pathname === '/auth/login')
  const devLogin = new URL(page.url())
  devLogin.pathname = '/auth/dev/login'
  await page.goto(devLogin.href)
  await page.locator('#dev-first-name').fill('Asha')
  await page.locator('#dev-last-name').fill('Test')
  await page.locator('#dev-email').fill('wireflow-asha@example.test')
  await Promise.all([
    page.waitForURL(home),
    page.locator('.dev-login-form button[type="submit"]').click(),
  ])
}

await signIn(a)
await account(a).locator('img').waitFor()
await until(() => account(a).locator('img').evaluate((img) => img.complete && img.naturalWidth > 0), 'signed-in avatar loads')
await account(a).click()
await menu(a, 'Account').waitFor()
await menu(a, 'Sign out').waitFor()
await a.keyboard.press('Escape')
const { member } = await session(a)
assert(member?.id)
ok(await local(a) === before, 'signing in leaves the browser draft unchanged')
assert.deepEqual(await contents(a, member.id), [])
ok(uploads.length === 0, 'signing in does not upload the browser draft')
if (process.env.WIREFLOW_SCREENSHOT) await a.screenshot({ path: process.env.WIREFLOW_SCREENSHOT })

await openCopies(a)
await dialog(a).getByRole('textbox', { name: 'Add name' }).fill(title)
await dialog(a).getByRole('button', { name: 'Save', exact: true }).click()
await dialog(a).getByText('Saved a copy.').waitFor()
assert.equal(uploads.length, 1)
assert.deepEqual(uploads[0].postDataJSON(), exported)
const [copy] = await contents(a, member.id)
assert.equal(copy.title, title)
ok(true, 'explicit Save uploaded only the exported diagram to the private library')

await b.goto(home)
await signIn(b)
assert.equal((await session(b)).member.id, member.id, 'separate sessions belong to the same member')
await openCopies(b)
await dialog(b).getByText('Saved items', { exact: true }).click()
await dialog(b).getByRole('button', { name: 'Open ' + title }).click()
await b.getByText('Start checkout', { exact: true }).waitFor()
await until(async () => (await cards(b).count()) === 2 && (await b.locator('.react-flow__edge').count()) === 1, 'second browser opened the same editable diagram')

await c.goto(home)
const { member: other } = await session(c)
assert(other?.id && other.id !== member.id)
await openCopies(c)
await dialog(c).getByText('Saved items', { exact: true }).click()
await dialog(c).getByText('No saved items yet.').waitFor()
const privateURL = at(app, api + '/copies/' + copy.id)
for (const [id, status] of [[other.id, 404], [member.id, 403]]) {
  assert.equal((await c.request.get(privateURL, { headers: { 'X-Wireflow-Member': id } })).status(), status)
}
ok(true, 'a different member cannot list or open the private copy, even with its ID')

await dialog(a).getByRole('button', { name: 'Close' }).click()
await account(a).click()
const logout = a.waitForEvent('domcontentloaded')
await menu(a, 'Sign out').click()
await logout
await account(a).click()
await menu(a, 'Sign in').waitFor()
assert.equal((await session(a)).member, null)
assert.equal((await a.request.get(privateURL)).status(), 401)
ok(await local(a) === before, 'sign-out revokes access and leaves the local canvas intact')

await openCopies(b)
await dialog(b).getByText('Saved items', { exact: true }).click()
b.once('dialog', (prompt) => prompt.accept())
await dialog(b).getByRole('button', { name: 'Delete ' + title }).click()
await dialog(b).getByText('Deleted the saved copy.').waitFor()
assert.deepEqual(await contents(b, member.id), [])
ok((await cards(b).count()) === 2, 'deleting a private copy leaves the current canvas intact')
await finish()
