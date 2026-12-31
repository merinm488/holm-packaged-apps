import { at, visitor, people, until, ok, finish } from '../../../scripts/browser.mjs'
import { readFile } from 'node:fs/promises'

const app = 'carbon'
const editor = page => page.locator('.CodeMirror')
const saveButton = page => page.getByRole('button', { name: 'Save Save', exact: true })
async function choose(page, label, option) {
  await page.getByRole('combobox', { name: label, exact: true }).locator('.dropdown-arrow').click()
  await page.getByRole('option', { name: option, exact: true }).click()
}
const text = page => page.locator('.CodeMirror-code').innerText()
const sample = 'const moonrise = "Juniper Ridge"'
const revised = 'const moonrise = "Cedar Basin"'
const title = 'Night sky palette'
const local = origin => new URL(origin).origin === new URL(at(app)).origin
const foreign = new Set()
const watched = async session => {
  const page = await visitor(app, session)
  page.context().on('request', request => {
    if (/^(http|ws)/.test(new URL(request.url()).protocol) && !local(request.url())) foreign.add(request.url())
  })
  return page
}
async function enter(page, code) {
  await editor(page).locator('textarea').focus()
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a')
  await page.keyboard.insertText(code)
  await until(async () => (await text(page)).includes(code), 'edited code appears in the preview')
}
async function download(page, button) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()])
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) }
}

const guest = await watched()
await guest.goto(at(app))
const login = guest.getByRole('link', { name: 'Sign in/up' })
await login.waitFor()
ok((await login.getAttribute('href')).includes('/auth/'), 'guest has a Holm sign-in link')
ok(await login.locator('img').isVisible(), 'guest account control has a local avatar')
const profileStyle = await login.evaluate(el => {
  const style = getComputedStyle(el)
  const avatar = getComputedStyle(el.querySelector('img'))
  return {
    font: style.fontFamily, size: style.fontSize, color: style.color, background: style.backgroundColor,
    outline: style.boxShadow, height: el.getBoundingClientRect().height, padding: style.padding,
    avatarWidth: avatar.width, avatarGap: avatar.marginRight,
  }
})
ok(profileStyle.font.startsWith('Arial') && profileStyle.size === '14px' && profileStyle.color === 'rgb(255, 255, 255)', 'sign-in matches Carbon’s white 14px button text')
ok(profileStyle.background === 'rgb(18, 18, 18)' && profileStyle.outline === 'rgb(255, 255, 255) 0px 0px 0px 1px inset' &&
  profileStyle.height === 40 && profileStyle.padding === '0px 16px' && profileStyle.avatarWidth === '20px' && profileStyle.avatarGap === '16px',
  'sign-in matches Carbon’s button border, size and avatar spacing')
ok((await saveButton(guest).count()) === 0, 'guest has no private save button')
await enter(guest, sample)
const png = await download(guest, guest.getByRole('button', { name: 'Quick export' }))
ok(png.name.endsWith('.png') && png.bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && png.bytes.length > 1000, 'guest exports a rendered PNG')
await guest.getByRole('button', { name: 'Export menu dropdown' }).click()
const svg = await download(guest, guest.getByRole('button', { name: 'SVG', exact: true }))
ok(svg.name.endsWith('.svg') && svg.bytes.toString().startsWith('<svg') && svg.bytes.includes('Juniper Ridge'), 'guest exports an SVG with the edited code')
ok(!(await guest.evaluate(() => location.href)).includes('moonrise'), 'guest code is not encoded in the URL')
const python = 'def count_stars(n):\n    return n + 1'
await editor(guest).dispatchEvent('drop', { dataTransfer: await guest.evaluateHandle(code => {
  const data = new DataTransfer()
  data.items.add(new File([code], 'sample.py', { type: 'text/plain' }))
  return data
}, python) })
await until(async () => (await text(guest)).includes('def count_stars(n):'), 'a dropped source file is loaded into the editor')
await choose(guest, 'Language', 'Python')
await until(async () => (await guest.locator('.CodeMirror-code .cm-keyword').allTextContents()).includes('def'), 'the bundled Python mode highlights Python syntax')
await login.click()
await guest.waitForURL('**/auth/login?**')
ok((await guest.title()).includes('Sign In'), 'guest sign-in opens Holm’s sign-in screen')

const [asha, ben] = people(app)
const owner = await watched(asha.session)
await owner.goto(at(app))
const menu = owner.locator('summary', { hasText: asha.name })
await menu.waitFor()
ok(await menu.locator('.holm-avatar').isVisible(), 'signed-in member has an avatar and account button')
await enter(owner, sample)
await choose(owner, 'Theme', 'Dracula')
await until(() => owner.locator('.CodeMirror.cm-s-dracula').isVisible(), 'non-default theme is applied')
await owner.getByPlaceholder('Add a name…').fill(title)
await saveButton(owner).click()
await owner.getByText('Snippet created', { exact: true }).waitFor()
const id = new URL(owner.url()).searchParams.get('snippet')
ok(id && !owner.url().includes('Juniper'), 'save creates a private link without embedding the code')
const privateURL = at(app, `/?snippet=${id}`)
const api = at(app, `/api/snippets/${id}`)

await owner.getByRole('button', { name: 'Save menu dropdown' }).click()
await owner.getByRole('button', { name: 'Delete', exact: true }).waitFor()
ok(!(await owner.getByRole('button', { name: /publish/i }).count()), 'the Save menu has no publish option')
await owner.getByRole('button', { name: 'Copy menu' }).click()
await owner.getByRole('button', { name: 'Copy private link' }).click()
await owner.getByText('Copied private link.').waitFor()
ok(await owner.evaluate(() => navigator.clipboard.readText()) === privateURL, 'private link can be copied explicitly')

const second = await watched(asha.session)
await second.goto(at(app))
await second.locator('summary', { hasText: asha.name }).click()
ok((await second.getByRole('link', { name: 'Account', exact: true }).getAttribute('href')).includes('/auth/'), 'account menu links to Holm account settings')
await second.getByRole('link', { name: 'Snippets', exact: true }).click()
await second.getByRole('link', { name: title }).click()
await until(async () => (await text(second)).includes(sample), 'same member can reopen the saved snippet in another browser context')
ok(await second.locator('.CodeMirror.cm-s-dracula').isVisible(), 'saved snippet restores its theme')
await enter(second, revised)
await saveButton(second).click()
await second.getByText('Snippet saved', { exact: true }).waitFor()
await owner.reload()
await until(async () => (await text(owner)).includes(revised), 'saved edits are visible after reload')

await guest.goto(privateURL)
await guest.getByRole('link', { name: 'Sign in to open this snippet.' }).waitFor()
ok((await guest.request.get(api)).status() === 401, 'guest cannot read snippet data')
const other = await watched(ben.session)
await other.goto(privateURL)
await other.getByText('Snippet not found.', { exact: true }).waitFor()
ok((await editor(other).count()) === 0, 'another account cannot render the owner’s code')
const sessionURL = at(app, '/api/session')
const { member } = await (await owner.request.get(sessionURL)).json()
const otherMember = (await (await other.request.get(sessionURL)).json()).member
const headers = { 'X-Carbon-Account': member.uid }
ok((await other.request.get(api, { headers: { 'X-Carbon-Account': otherMember.uid } })).status() === 404, 'another account cannot read the owner’s snippet through the API')
ok((await other.request.delete(api, { headers: { 'X-Carbon-Account': otherMember.uid, Origin: new URL(at(app)).origin } })).status() === 404, 'another account cannot delete the owner’s snippet')
ok((await other.request.delete(api, { headers })).status() === 403, 'a stale account header cannot delete a snippet')
ok((await owner.request.patch(api, { headers: { ...headers, Origin: 'https://example.invalid' }, data: { code: 'not accepted' } })).status() === 403, 'snippet writes reject the wrong origin')
ok((await owner.request.patch(api, { headers: { ...headers, Origin: new URL(at(app)).origin }, data: { code: 'x', name: 'x'.repeat(530_000) } })).status() === 413, 'oversized saves are refused')
ok((await owner.request.get(api, { headers })).headers()['cache-control'].includes('no-store'), 'snippet reads are not cacheable')

await owner.getByRole('button', { name: 'Save menu dropdown' }).click()
await owner.getByRole('button', { name: 'Delete', exact: true }).click()
await owner.getByRole('button', { name: 'Are you sure?' }).click()
await owner.getByText('Snippet deleted', { exact: true }).waitFor()
ok((await owner.request.get(api, { headers })).status() === 404, 'delete removes the private snippet')
await menu.click()
await owner.getByRole('button', { name: 'Sign out' }).click()
await owner.getByRole('link', { name: 'Sign in/up' }).waitFor()
ok((await owner.request.get(api)).status() === 401, 'sign-out clears the session')
ok(!foreign.size, `no cross-origin requests: ${[...foreign].join(', ')}`)
await finish()
