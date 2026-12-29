// Run against the disposable node left up by node scripts/try.mjs puck --stay.
import { at, visitor, until, finish } from '../../scripts/browser.mjs'
import { editorSession } from './editor-session.mjs'

const app = 'puck'
const heading = 'This page was built with Puck'
const png = (name) => new URL('listing/' + name + '.png', import.meta.url).pathname

const published = await visitor(app)
await published.goto(at(app))
await published.getByRole('heading', { name: heading }).waitFor()
await until(() => published.locator('img[src="/example/landscape.svg"]').evaluate((img) => img.complete && img.naturalWidth > 0), 'local example image loaded')
await published.screenshot({ path: png('published') })

const editor = await visitor(app, editorSession())
await editor.goto(at(app, '/edit'))
await editor.frameLocator('#preview-frame').getByRole('heading', { name: heading }).click()
await editor.getByLabel('Holm account').click()
await editor.getByRole('button', { name: 'Save draft' }).waitFor()
await editor.screenshot({ path: png('editor') })
await finish()
