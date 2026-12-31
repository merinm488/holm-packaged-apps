// Run with a disposable Holm node left up by scripts/try.mjs --stay.
import { at, visitor, people, until, finish } from '../../scripts/browser.mjs'

const app = 'carbon'
const [,, member] = people(app)
const page = await visitor(app, member.session)
await page.goto(at(app))
const code = `const fieldNotes = [
  { station: 'Juniper Ridge', wind: 'calm', stars: 23 },
  { station: 'Cedar Basin', wind: 'west', stars: 18 },
]

const total = fieldNotes.reduce((sum, { stars }) => sum + stars, 0)
console.log(\`Counted \${total} stars before midnight.\`)
`
await page.locator('.CodeMirror textarea').focus()
await page.keyboard.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a')
await page.keyboard.insertText(code)
await until(async () => (await page.locator('.CodeMirror-code').innerText()).includes('Juniper Ridge'), 'sample code renders')
await page.getByPlaceholder('Add a name…').fill('Field notes')
await page.evaluate(() => document.fonts.ready)
await page.locator('summary', { hasText: member.name }).click()
await page.getByRole('button', { name: 'Sign out' }).waitFor()
await page.mouse.move(1200, 740)
await page.screenshot({ path: new URL('listing/editor.png', import.meta.url).pathname })
await finish()
