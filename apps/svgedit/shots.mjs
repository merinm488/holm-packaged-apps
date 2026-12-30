// Run on the disposable node left up by: node scripts/try.mjs svgedit --stay
import { at, visitor, people, finish } from '../../scripts/browser.mjs'

const app = 'svgedit'
const [,, member] = people(app)
const page = await visitor(app, member.session)
await page.goto(at(app))
const avatar = page.getByLabel('Account menu: ' + member.name, { exact: true })
await avatar.waitFor()
const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="540" viewBox="0 0 900 540">
<g><title>Evening sky</title>
<path fill="#29354d" d="M0 0h900v540H0z"/>
<path fill="#4e5873" d="M0 178h900v185H0z"/>
<path fill="#796881" d="M0 247h900v157H0z"/>
<path fill="#c17e83" d="M0 302h900v115H0z"/>
<circle fill="#f6c18f" cx="638" cy="265" r="65"/>
<path fill="#e4bbb1" d="M106 127h161l30 5H87zm221 28h78l24 4H312zm353 23h137l20 5H662z"/>
<path fill="#d6c3be" d="M72 63h3v3h-3zm94 30h4v4h-4zm208-45h3v3h-3zm137 35h3v3h-3zm230-27h4v4h-4zm94 56h3v3h-3z"/>
</g><g><title>Ridgeline</title>
<path fill="#74708e" d="M0 376l52-49 42 20 111-164 111 142 73-63 103 119 102-81 50 44 85-94 77 74 44-34 50 51v104H0z"/>
<path fill="#544f73" d="M0 395l134-63 89 38 64-62 62 23 67 45 75-37 96 40 127-97 89 72 97 32v154H0z"/>
<path fill="#f0c6b5" d="M205 183l51 65-31-10-22 6-16-13-23 15zm524 67l38 37-33-10-25 7-16 6z"/>
<path fill="#494866" d="M0 418l115-24 72 11 84-36 83 43 66-10 91 11 102-24 86 6 84-27 117 39v133H0z"/>
</g><g><title>Lake and pine shore</title>
<path fill="#476179" d="M0 433h900v107H0z"/>
<path fill="#6a7c91" d="M220 453h168v3H220zm271 9h177v3H491zm-146 18h222v3H345zm96 22h111v3H441zm-72 18h235v3H369z"/>
<path fill="#c59499" d="M596 446h107v3H596zm-58 27h107v3H538zm-132 18h214v3H406z"/>
<path fill="#283b53" d="M0 453l89 2 41 18 49 4 47 28 64 13 28 22H0zm900-28-83 12-31 31-45 16-16 21-55 35h230z"/>
<path fill="#232f45" d="M58 401l-15 28h9l-18 28h15l-20 29h58l-20-29h15l-18-28h9zm74 39-11 21h7l-14 22h9l-14 21h46l-14-21h9l-14-22h7zm698-67-20 37h10l-24 38h17l-24 34h82l-25-34h17l-23-38h9zm-71 59-13 25h8l-17 25h10l-20 27h64l-20-27h10l-17-25h8z"/>
</g></svg>`
await page.evaluate(svg => window.svgEditor.loadSvgString(svg), artwork)
await avatar.click()
await page.getByLabel('Drawing name').fill('Evening at Juniper Lake')
await page.getByRole('button', { name: 'Save', exact: true }).click()
await page.getByText('Saved Evening at Juniper Lake.', { exact: true }).waitFor()
await page.locator('#holm-status').filter({ hasText: 'Saved' }).waitFor({ state: 'hidden' })
await page.mouse.move(1060, 730)
await page.screenshot({ path: new URL('listing/editor.png', import.meta.url).pathname })
await finish()
