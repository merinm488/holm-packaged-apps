import { execFileSync } from 'node:child_process'
import { cpSync, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { change } from '../../scripts/change.mjs'

// JS Paint ships browser-ready files in git. Stage those and change only the output.
const out = 'holm-web'
const tracked = execFileSync('git', ['ls-files', '-z', '--', 'index.html', 'favicon.ico', 'manifest.webmanifest', 'browserconfig.xml', 'audio', 'images', 'lib', 'localization', 'src', 'styles'], { encoding: 'utf8' }).split('\0').filter(Boolean)
const skip = /^(?:images\/(?:88x31|about|winter|dark|occult|meta)\/|lib\/(?:firebase\.js|discord-embedded|os-gui\.patch|98\.css\/(?:98\.custom-src\.css|modified-build\.js)|os-gui\/build\/(?:blue|peggys-pastels)\.css)|styles\/(?:about\.css|legal\.css|themes\/(?:winter|dark|occult|red-wine|vista-esque-midnight-green)\.css)|src\/(?:electron-|discord-|vaporwave-fun\.js|test-news\.js|konami\.js|repack-spritesheet\.js|copy-inkscape-labels\.js))/
rmSync(out, { recursive: true, force: true })
for (const path of tracked) {
  if (skip.test(path) || /\.(?:map|psd|blend|d\.ts|md)$/.test(path) || path.split('/').some((part) => part.startsWith('.'))) continue
  if (path.startsWith('localization/') && !/^localization\/[^/]+\/localizations\.js$/.test(path)) continue
  if (path.startsWith('lib/pdf.js/web/') && !path.startsWith('lib/pdf.js/web/cmaps/')) continue
  if (path.startsWith('lib/tracky-mouse/') && !/^lib\/tracky-mouse\/(?:LICENSE\.txt$|core\/|images\/tracky-mouse-logo-512\.png$)/.test(path)) continue
  if (path.startsWith('lib/tracky-mouse/core/package')) continue
  if (!lstatSync(path).isFile()) throw new Error('Not a regular file: ' + path)
  const dest = join(out, path)
  mkdirSync(dirname(dest), { recursive: true })
  cpSync(path, dest)
}

const read = (file) => readFileSync(join(out, file), 'utf8')
const adjust = (file, swaps) => change(join(out, file), swaps)
// A moved integration marker should fail, not silently leave a hosted call in the build.
function section(file, pattern, replacement = '') {
  const matches = [...read(file).matchAll(pattern)]
  if (matches.length !== 1) throw new Error(file + ': expected one block matching ' + pattern + ', found ' + matches.length)
  adjust(file, [[matches[0][0], replacement]])
}

section('index.html', /\t<!-- This should mirror CSP[\s\S]*?\n\t">\n/g) // Holm sets CSP via headers.
section('index.html', /\t<script type="module" src="src\/test-news\.js"><\/script>[\s\S]*?\n\t<div id="news" hidden>[\s\S]*?\n\t<\/div>/g,
  '\t<div id="news" hidden><p>This copy is packaged for Holm. <a href="https://jspaint.app/about.html" target="_blank" rel="noopener">Visit the JS Paint project</a> for news.</p></div>')
const scripts = [...read('index.html').matchAll(/<script src="((?:lib\/[\w./$-]+|src\/app-localization\.js))"><\/script>/g)].map(([, path]) => path)
if (!scripts.includes('src/app-localization.js') || !scripts.includes('lib/jquery-3.4.1.min.js')) throw new Error('Startup script markers changed')
const preloads = scripts.map((path) => '<link rel="preload" as="script" href="' + path + '">').join('\n')
adjust('index.html', [
  ['<head>', '<head>\n<style>@view-transition { navigation: auto; }</style>\n' + preloads + '\n<link rel="modulepreload" href="src/app.js">\n<script src="/holm-storage/navigation.js"></script>'],
  ['</head>', '<link rel="stylesheet" href="/holm-storage/account.css">\n</head>'],
  ['</body>', '<script type="module" src="/holm-storage/editor.js"></script>\n</body>'],
  ['\t<script type="module" src="src/konami.js"></script>\n\t<script type="module" src="src/vaporwave-fun.js"></script>\n', ''],
  ['\t<script type="module" src="src/imgur.js"></script>\n', ''],
  ['href="about.html"', 'href="https://jspaint.app/about.html"'],
  ['href="privacy.html"', 'href="https://jspaint.app/privacy.html"'],
  ['https://jspaint.app/images/icons/og-image-279x279.jpg', '/images/icons/og-image-279x279.jpg'],
  ['\t<meta name="twitter:image" content="https://jspaint.app/images/meta/twitter-card-plz-no-crop.png">\n', ''],
])
adjust('src/error-handling-basic.js', [['href="about.html"', 'href="https://jspaint.app/about.html"']])

// Preserve native device hooks for signed-out drawing and for palette, clipboard and export actions.
adjust('src/functions.js', [
  ['const { file, fileHandle } = await systemHooks.showOpenFileDialog({ formats: image_formats });\n\topen_from_file(file, fileHandle);',
    'const { file, fileHandle } = await systemHooks.showOpenFileDialog({ formats: image_formats, holmPurpose: "open-drawing" });\n\tif (file) open_from_file(file, fileHandle);'],
  ['dialogTitle: localize("Save As"),\n\t\tformats: image_formats,\n\t\tdefaultFileName: file_name,',
    'dialogTitle: localize("Save As"),\n\t\tholmPurpose: "save-drawing",\n\t\tformats: image_formats,\n\t\tdefaultFileName: file_name,'],
  ['if (!save_file_handle || file_name.match(/\\.(svg|pdf)$/i)) {',
    'if (systemHooks.holmUseSaveAs?.() || !save_file_handle || file_name.match(/\\.(svg|pdf)$/i)) {'],
  ['async function load_image_from_uri(uri) {',
    'async function load_image_from_uri(uri) {\n\tif (!/^(blob|data):/i.test(uri)) throw new Error("Download the image to your device before opening it in JS Paint.");'],
])
section('src/functions.js', /\tconst uris_to_try = \(is_download && !is_localhost\) \? \[[\s\S]*?\] : \[uri\];/g, '\tconst uris_to_try = [uri];')
section('src/functions.js', /\tconst is_localhost = [^\n]+\n/g)
section('src/functions.js', /\tif \(is_discord_embed\) \{\n\t\t\/\/ No checking for updates[\s\S]*?(?=\n}\n)/g,
  '\t$("#jspaint-update-status-area").attr("hidden", "hidden");')
section('src/functions.js', /\t\t\t\$win\.\$Button\("Upload to Imgur", \(\) => \{[\s\S]*?\n\t\t\t}\);\n/g)
const imgur = 'import { show_imgur_uploader } from "./imgur.js";\n'
adjust('src/functions.js', [[imgur, '']])
adjust('src/menus.js', [[imgur, '']])
rmSync(join(out, 'src/imgur.js'))

function menu(label, indent = '\t\t') {
  const file = 'src/menus.js'
  const pattern = new RegExp('^' + indent + '\\{\\n[\\s\\S]*?^' + indent + '\\},\\n', 'gm')
  const items = [...read(file).matchAll(pattern)].filter(([item]) => item.includes('\n' + indent + '\tlabel: localize("' + label + '"),'))
  if (items.length !== 1) throw new Error('Expected one menu item named ' + label)
  adjust(file, [[items[0][0], '']])
}
for (const label of ['&Upload To Imgur', '&Load From URL', '&Multi-User', '&Speech Recognition']) menu(label)
for (const label of ['Classic &Dark', '&Winter', '&Occult']) menu(label, '\t\t\t\t')

// Allow local recovery sessions only, including when somebody opens a legacy online link.
section('src/sessions.js', /\nclass FirebaseSession\b[\s\S]*?(?=\nlet current_session;)/g)
section('src/sessions.js', /\n\t\t\tlet online_session_implementation[\s\S]*?\n\t\t}\n\t} else if \(load_from_url_match\) \{[\s\S]*?(?=\n\t} else \{\n\t\tlog\("No session ID)/g,
  '\n\t\t\tcurrent_session = new LocalSession(session_id);\n\t\t}')
section('src/sessions.js', /\n\tconst load_from_url_match = [^\n]+/g)
adjust('src/sessions.js', [['(session|local):(.*)', '(local):(.*)']])
adjust('src/helpers.js', [
  ['export const is_discord_embed = query_params.get("frame_id") != null;', 'export const is_discord_embed = false;'],
  ['icon_img.src = `help/${file_name}`;', 'icon_img.src = "/holm-storage/history.svg";'],
  ['load_image_simple(`help/${tool.help_icon}`)', 'load_image_simple("/holm-storage/history.svg")'],
])
section('src/theme.js', /\tconst grinch = localStorage[\s\S]*?(?=\n} catch \(error\))/g,
  '\tconst saved = localStorage[theme_storage_key];\n\tcurrent_theme = ["classic.css", "modern.css", "modern-dark.css", "bubblegum.css"].includes(saved) ? saved : default_theme;')
adjust('src/theme.js', [['const set_theme = (theme) => {', 'const set_theme = (theme) => {\n\tif (!["classic.css", "modern.css", "modern-dark.css", "bubblegum.css"].includes(theme)) theme = default_theme;']])

// Keep the import contracts intact without shipping network-backed speech or Windows help.
writeFileSync(join(out, 'src/speech-recognition.js'), `export const speech_recognition_active = false, speech_recognition_available = false;
export const trace_and_sketch = () => {}, trace_and_sketch_stop = () => {};
export const enable_speech_recognition = () => {}, disable_speech_recognition = () => {};
export const interpret_command = () => [];
`)
writeFileSync(join(out, 'src/help.js'), `import { showMessageBox } from "./msgbox.js";
export function show_help() {
  showMessageBox({ title: "JS Paint help", message: "Use the tools and colors to draw. Open and save device files from the File menu, or sign in to use a private PNG library. Visit the JS Paint project from Help → About Paint for more information.", iconID: "info" });
}
`)
