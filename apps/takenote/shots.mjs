// Run against a disposable node left up with: node scripts/try.mjs takenote --stay
import { at, visitor, people, until, finish } from '../../scripts/browser.mjs'

const app = 'takenote'
const landing = await visitor(app)
await landing.goto(at(app))
await landing.getByLabel('Account menu').click()
await landing.getByRole('link', { name: 'Sign in', exact: true }).waitFor()
await landing.screenshot({ path: new URL('listing/landing.png', import.meta.url).pathname })

const [, , chioma] = people(app)
const page = await visitor(app, chioma.session)
await page.goto(at(app, '/app'))
await page.locator('.CodeMirror').waitFor()
await page.getByTestId('sidebar-action-create-new-note').click()
await page.locator('.CodeMirror').click()
await page.keyboard.insertText("# Weekend trail plan\n\nMeet at the visitor center at **9:00**.\n\n## Pack list\n\n- Water and lunch\n- Paper map\n- Rain jacket\n\n> If it rains, take the shorter loop.")
await until(async () => (await (await page.request.get(at(app, '/api/sync'))).json()).notes.some(({ text }) => text.startsWith('# Weekend trail plan')), 'sample note saved')
await page.locator('.note-menu-bar nav').first().getByRole('button').first().click()
await page.getByRole('heading', { name: 'Weekend trail plan' }).waitFor()
await page.screenshot({ path: new URL('listing/editor.png', import.meta.url).pathname })
await finish()
