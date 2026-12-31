import { randomUUID } from 'node:crypto'
import { at, visitor, people, ok, until, finish } from '../../../scripts/browser.mjs'
import { editorSession } from '../editor-session.mjs'

const app = 'puck'
const path = '/trail-' + randomUUID()
const heading = 'This page was built with Puck'
const edited = 'Atlantic Trail Club'
const api = (route, page = path) => at(app, `${route}?path=${encodeURIComponent(page)}`)
const [, ben] = people(app)
const guest = await visitor(app)
const member = await visitor(app, ben.session)
const editor = await visitor(app, editorSession())

await guest.goto(at(app))
const notices = await guest.request.get(at(app, '/assets/third-party-notices.txt'))
const noticeText = await notices.text()
ok(notices.ok() && /^react@/m.test(noticeText) && /^react-dom@/m.test(noticeText) && /Permission is hereby granted/.test(noticeText), 'the build serves the bundled dependency license notices')
await until(() => guest.getByRole('heading', { name: heading }).isVisible(), 'a visitor sees the published example')
await until(() => guest.locator('img[src="/example/landscape.svg"]').evaluate((img) => img.complete && img.naturalWidth > 0), 'the example image is served locally')
const { data } = await (await guest.request.get(api('/api/pages', '/'))).json()
const write = (page, route, expectedRevision) => page.request.post(at(app, route), {
  headers: { Origin: at(app).slice(0, -1) },
  data: { path, data, expectedRevision },
})
ok((await write(editor, '/puck/api', 0)).ok(), 'starting example copied to an isolated test path')

await guest.goto(at(app, `${path}/edit`))
await guest.getByLabel('Holm account').click()
const signIn = guest.getByRole('link', { name: 'Sign in', exact: true })
await signIn.waitFor()
ok(new URL(await signIn.getAttribute('href'), at(app)).pathname === '/auth/login', 'the avatar links to Holm sign-in')
ok((await guest.request.get(api('/api/draft'))).status() === 401, 'signed-out visitors cannot read saved drafts')
ok((await member.request.get(api('/api/draft'))).status() === 403, 'other members cannot read saved drafts')
ok((await write(member, '/api/draft', 1)).status() === 403, 'other members cannot save drafts')
ok((await write(member, '/puck/api', 1)).status() === 403, 'other members cannot publish')

await editor.goto(at(app, `${path}/edit`))
const preview = editor.frameLocator('#preview-frame')
await editor.getByText('Audit', { exact: true }).click()
await until(() => editor.getByText(`H1: ${heading}`, { exact: true }).isVisible(), 'the heading audit sees the example')
await preview.getByRole('heading', { name: heading }).click()
await editor.getByPlaceholder('Enter a title', { exact: true }).filter({ visible: true }).fill(edited)
await until(() => preview.getByRole('heading', { name: edited }).isVisible(), 'editing a block updates the canvas')
await editor.getByLabel('Holm account').click()
const saved = editor.waitForResponse((r) => new URL(r.url()).pathname === '/api/draft' && r.request().method() === 'POST')
await editor.getByRole('button', { name: 'Save draft', exact: true }).click()
ok((await saved).ok(), 'save draft succeeds from the account menu')

await guest.goto(at(app, path))
await until(() => guest.getByRole('heading', { name: heading }).isVisible(), 'a draft does not change the public page')
ok(await guest.getByRole('heading', { name: edited }).count() === 0, 'the draft headline is not visible to a guest')
await editor.reload()
await until(() => preview.getByRole('heading', { name: edited }).isVisible(), 'saved edits survive reloading the editor')
ok((await write(editor, '/puck/api', 1)).status() === 409, 'a stale revision cannot overwrite the draft')

const published = editor.waitForResponse((r) => new URL(r.url()).pathname === '/puck/api' && r.request().method() === 'POST')
await editor.getByText('Publish', { exact: true }).click()
ok((await published).ok(), 'publishing succeeds from the editor')
await guest.reload()
await until(() => guest.getByRole('heading', { name: edited }).isVisible(), 'the saved change is public only after publishing')

await editor.getByLabel('Holm account').click()
await editor.getByRole('button', { name: 'Sign out', exact: true }).click()
await until(() => editor.getByLabel('Holm account').isVisible(), 'editor reloads on sign-out')
await until(async () => (await (await editor.request.get(at(app, '/api/me'))).json()).member === null, 'sign-out clears the Holm session')
await finish()
