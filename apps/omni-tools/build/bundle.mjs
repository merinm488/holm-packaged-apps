import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { build } from 'vite';
import react from '@vitejs/plugin-react-swc';
import tsconfigPaths from 'vite-tsconfig-paths';

const root = process.cwd();
const src = join(root, 'src');
const wrapper = join(root, 'holm-build');
const dependencies = join(root, 'node_modules');
const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
const pin = JSON.parse(readFileSync('package.json', 'utf8')).version;

// Only import metadata for shipped routes. Disabled tools and their lazy chunks
// cannot be reached by discovery, bookmarks, or a direct URL.
const groups = {
  'pages/tools/audio': ['audioTools', []],
  'pages/tools/video': ['videoTools', []],
  'pages/tools/image/generic': ['imageGenericTools', [
    'editor', 'compress', 'crop', 'change-opacity', 'change-colors', 'create-transparent', 'qr-code', 'watermark', 'split'
  ]],
  'pages/tools/converters': ['convertersTools', ['convert-to-webp', 'convert-to-jpg']],
  'pages/tools/pdf': ['pdfTools', [
    'split-pdf:meta', 'rotate-pdf', 'merge-pdf:meta', 'pdf-to-epub:meta', 'pdf-to-png', 'form-pdf', 'convert-to-pdf', 'extract-images-from-pdf:meta'
  ]]
};
const groupPrefix = '\0holm-group:';
const notes = new Set();
let pdfWorkerRedirects = 0;
const licenses = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'Zlib', '(MIT AND Zlib)']);
const notices = [readFileSync('LICENSE', 'utf8'), readFileSync(join(wrapper, 'Quicksand-OFL.txt'), 'utf8')];
const plugin = {
  name: 'holm-omnitools',
  enforce: 'pre',
  resolveId(id, importer) {
    if (id === 'components/Hero') return '\0holm-hero';
    if (id === '@utils/bookmark') return join(wrapper, 'session.mjs');
    if (id === '@monaco-editor/react') return join(wrapper, 'monaco.mjs');
    if (id === 'browser-image-compression') return join(wrapper, 'compression.mjs');
    if (id === '@iconify/react') return join(wrapper, 'icons.jsx');
    if (id === 'heic-to') return join(wrapper, 'heic.mjs');
    if (id === 'react-pdf') return join(wrapper, 'pdf.jsx');
    const target = id.startsWith('.') && importer ? resolve(dirname(importer), id) : join(src, id);
    if (!target.startsWith(`${src}/`)) return;
    const path = target.slice(src.length + 1);
    if (path === 'components/ToolHeader') return '\0holm-tool-header';
    if (path === 'components/Navbar') return join(wrapper, 'navbar.jsx');
    if (Object.hasOwn(groups, path)) return groupPrefix + path;
  },
  load(id) {
    if (id === '\0holm-hero' || id === '\0holm-tool-header') {
      const original = id === '\0holm-hero' ? 'Hero' : 'ToolHeader';
      return `import View from ${JSON.stringify(join(src, `components/${original}.tsx`))};
        import { bookmarkView } from ${JSON.stringify(join(wrapper, 'bookmark-view.jsx'))};
        export default bookmarkView(View);`;
    }
    if (!id.startsWith(groupPrefix)) return;
    const path = id.slice(groupPrefix.length);
    const [name, entries] = groups[path];
    const imports = entries.map((item, index) => {
      const [directory, exported = 'tool'] = item.split(':');
      const stem = join(src, path, directory, 'meta');
      const file = ['.ts', '.tsx'].map((ext) => stem + ext).find(existsSync);
      if (!file) throw new Error(`No tool metadata: ${stem}`);
      return `import { ${exported} as tool${index} } from ${JSON.stringify(file)};`;
    });
    return `${imports.join('\n')}\nexport const ${name} = [${entries.map((_, i) => `tool${i}`).join(', ')}];`;
  },
  renderChunk(code) {
    const cdn = '//cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    if (code.includes(cdn)) pdfWorkerRedirects++;
    const result = code.replaceAll(cdn, '/vendor/pdf.worker.min.js')
      .replaceAll('https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs', '/vendor')
      .replaceAll('https://cdn.jsdelivr.net/npm/browser-image-compression@2.0.2/dist/browser-image-compression.js', '/vendor/browser-image-compression.js');
    if (code !== result) return { code: result, map: null };
  },
  generateBundle(_, bundle) {
    for (const output of Object.values(bundle)) {
      if (output.type !== 'chunk') continue;
      for (const [id, module] of Object.entries(output.modules)) {
        if (!module.renderedLength) continue;
        const match = id.match(/^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//);
        if (match) notes.add(match[1]);
      }
    }
  }
};

await build({
  configFile: false,
  plugins: [plugin, react(), tsconfigPaths()],
  define: { 'process.env': {}, __APP_VERSION__: JSON.stringify(pin), __COMMIT_HASH__: JSON.stringify(commit) },
  build: { assetsInlineLimit: 0 },
  worker: { format: 'es' }
});
if (pdfWorkerRedirects !== 1) throw new Error('Review the PDF form worker URL for this release.');

mkdirSync('dist/vendor', { recursive: true });
cpSync(join(dependencies, 'browser-image-compression/dist/browser-image-compression.js'), 'dist/vendor/browser-image-compression.js');
const pdf = join(dependencies, 'react-pdf/node_modules/pdfjs-dist');
cpSync(join(pdf, 'build/pdf.worker.min.js'), 'dist/vendor/pdf.worker.min.js');
notes.add(pdf);

for (const directory of [...notes].sort()) {
  const metadata = join(directory, 'package.json');
  if (!existsSync(metadata)) continue;
  const { name, version, license } = JSON.parse(readFileSync(metadata, 'utf8'));
  const selected = /^(?:\()?MIT OR /.test(license) ? 'MIT' : name === 'dompurify' && license === '(MPL-2.0 OR Apache-2.0)' ? 'Apache-2.0' : license;
  if (!licenses.has(selected)) throw new Error(`Review the browser dependency license: ${name} ${license}`);
  notices.push(`${name} ${version} — ${selected}`);
  for (const file of readdirSync(directory, { withFileTypes: true })) {
    if (file.isFile() && /^(?:licen[cs]e|copying|notice|thirdpartynotices)(?:\.|$)/i.test(file.name)) {
      notices.push(readFileSync(join(directory, file.name), 'utf8'));
    }
  }
}
writeFileSync('dist/third-party-notices.txt', notices.join('\n\n') + '\n');
