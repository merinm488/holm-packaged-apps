import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Assemble a separate web root from build output. Do not change upstream files.
const root = fileURLToPath(new URL('.', import.meta.url))
const dist = join(root, 'dist/editor')
const web = join(root, 'holm-web')
const assets = join(web, 'assets')
const staging = join(assets, 'build')
await rm(web, { recursive: true, force: true })
await mkdir(staging, { recursive: true })
const paths = ['Editor.js', 'svgedit.css', 'browser-not-supported.js', 'images', 'extensions']
const unused = /^extensions\/ext-(?:storage|overview_window|helloworld)(?:\/|$)/
for (const path of paths) {
  await cp(join(dist, path), join(staging, path), {
    recursive: true,
    filter: file => !file.endsWith('.map') && !unused.test(file.slice(dist.length + 1))
  })
}
// Holm's release format omits node_modules directories. Keep the bundled file
// under a public vendor path and change only the emitted extension import.
const openSave = join(staging, 'extensions/ext-opensave/ext-opensave.js')
const extension = await readFile(openSave, 'utf8')
const bundledImport = '../node_modules/browser-fs-access/dist/index.modern.js'
if (extension.split(bundledImport).length !== 2) throw new Error('Open/Save dependency import changed; review release staging')
await rename(join(staging, 'extensions/node_modules'), join(staging, 'extensions/vendor'))
await writeFile(openSave, extension.replace(bundledImport, '../vendor/browser-fs-access/dist/index.modern.js'))

for (const path of ['drawing-library.js', 'drawing-library.css', 'editor-layout.js', 'library-events.js']) {
  await cp(join(root, 'holm-' + path), join(staging, path))
}

// Version the whole tree so relative imports and extension assets keep working.
const hash = createHash('sha256')
for (const path of (await readdir(staging, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile())
  .map(entry => join(entry.parentPath, entry.name).slice(staging.length + 1)).sort()) {
  const bytes = await readFile(join(staging, path))
  hash.update(JSON.stringify([path, bytes.length])).update(bytes)
}
const version = hash.digest('hex').slice(0, 20)
await rename(staging, join(assets, version))
const entry = await readFile(join(root, 'holm-index.html'), 'utf8')
await writeFile(join(web, 'index.html'), entry.replaceAll('__HOLM_ASSET_VERSION__', version))

// These stock paths are relative to the document, not the module. An HTML base
// element would also move SVG fragment references, so don't set one.
for (const path of ['images/logo.svg', 'images/eye.svg', 'images/cursors', 'components']) {
  const dest = join(web, path)
  await mkdir(dirname(dest), { recursive: true })
  await cp(join(dist, path), dest, { recursive: true })
}
const fallback = await readFile(join(dist, 'browser-not-supported.html'), 'utf8')
const iframe = '<iframe src="https://caniuse.com/#cats=SVG"></iframe>'
if (fallback.split(iframe).length !== 2) throw new Error('Browser fallback iframe changed; review for outside requests')
await writeFile(join(web, 'browser-not-supported.html'), fallback.replace(iframe, ''))

// Keep redistribution notices for the shipped bundles, not dev dependencies.
// Editor.js consumes the prebuilt svgcanvas package, so inspect both maps.
const maps = ['dist/editor/Editor.js.map', 'packages/svgcanvas/dist/svgcanvas.js.map',
  ...((await readdir(join(dist, 'extensions'), { recursive: true }))
    .map(path => 'extensions/' + path)
    .filter(path => path.endsWith('.map') && !unused.test(path))
    .map(path => 'dist/editor/' + path))]
const dependencies = new Set()
for (const path of maps) {
  const { sources } = JSON.parse(await readFile(join(root, path), 'utf8'))
  for (const source of sources) {
    for (const [, name] of source.matchAll(/(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)/g)) dependencies.add(name)
  }
}
// Chromium's License here is BSD-3-Clause (pathseg). rgbcolor offers MIT;
// choose Apache-2.0 for DOMPurify, not its alternative MPL terms.
const permissive = new Map([
  ['MIT', 'MIT'], ['Apache-2.0', 'Apache-2.0'], ['(MIT AND Zlib)', 'MIT and Zlib'],
  ["Chromium's License", 'BSD-3-Clause'], ['MIT OR SEE LICENSE IN FEEL-FREE.md', 'MIT'],
  ['(MPL-2.0 OR Apache-2.0)', 'Apache-2.0']
])
const notices = join(web, 'notices')
await mkdir(notices)
for (const [from, to] of [
  ['LICENSE-MIT.txt', 'SVG-Edit.txt'], ['AUTHORS', 'SVG-Edit-AUTHORS.txt'],
  ['src/editor/components/jgraduate/LICENSE-Apache2.0.txt', 'jgraduate.txt']
]) await cp(join(root, from), join(notices, to))
const summary = ['SVG-Edit and bundled third-party notices', '']
for (const name of [...dependencies].sort()) {
  const folder = join(root, 'node_modules', name)
  const { license, version } = JSON.parse(await readFile(join(folder, 'package.json'), 'utf8'))
  const terms = permissive.get(license)
  const files = (await readdir(folder)).filter(path => /^(?:licen[cs]e|notice|copying)(?:[.-]|$)/i.test(path) && path !== 'LICENSE-MPL')
  if (!terms || !files.length) throw new Error(`Review the redistribution terms for ${name} (${license})`)
  for (const path of files) await cp(join(folder, path), join(notices, `${name.replace('/', '-')}-${path}.txt`))
  summary.push(`${name} ${version}: ${terms}`)
}
await writeFile(join(notices, 'bundles.txt'), summary.join('\n') + '\n')
