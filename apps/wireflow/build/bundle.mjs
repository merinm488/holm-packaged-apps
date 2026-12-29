import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { build } from 'esbuild';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';

const root = process.cwd();
const web = 'holm-out/web';
const read = (path) => readFile(path, 'utf8');

// Adapt only the module esbuild reads. Keep all upstream files untouched.
function once(source, pattern, replacement = '') {
  const matches = [...source.matchAll(pattern)];
  if (matches.length !== 1) throw new Error(`Expected one Wireflow hook: ${pattern} (found ${matches.length})`);
  return source.replace(matches[0][0], () => replacement);
}
const integration = {
  name: 'holm-editor',
  setup(builder) {
    builder.onLoad({ filter: /[\\/]components[\\/]editor[\\/]flow-editor\.tsx$/ }, async ({ path }) => {
      let source = await read(path);
      source = once(source, /^import .*from "@\/components\/ai\/use-ai-panel";\n/gm,
        'import HolmAccountMenu from "@/holm-build/holm-account-menu";\nimport HolmCopies from "@/holm-build/holm-copies";\n');
      source = once(source, /^  Sparkles,\n/gm);
      source = once(source, /^  const ai = useAiPanel\(\);\n/gm,
        '  const [holmMenuOpen, setHolmMenuOpen] = useState(false);\n  const [showHolmCopies, setShowHolmCopies] = useState(false);\n');
      source = once(source, /          \{\/\* AI and Open file:[^\n]+\n[\s\S]*?\n          <\/button>\n/g);
      source = once(source, /          \{\/\* On a phone, AI and Open file are in this menu instead\. \*\/\}\n/g);
      source = once(source, /                \{\n *label: ai\.failed[^\n]+\n[^\n]+\n[^\n]+\n                \},\n/g);
      source = once(source, /          \{ai\.Panel && \(\n[\s\S]*?\n          \)\}\n/g);
      source = once(source, /            Export JSON\n          <\/button>/g, `            Export JSON
          </button>
          <HolmAccountMenu
            onOpenChange={setHolmMenuOpen}
            onSavedCopies={() => setShowHolmCopies(true)}
            onError={(message) => say(notice(message, "error"))}
          />`);
      source = once(source, /          <UpdatePrompt \/>/g, `          <UpdatePrompt />
          {(holmMenuOpen || showHolmCopies) && (
            <HolmCopies
              open={showHolmCopies}
              snapshot={() => serializeFile(store.diagram())}
              onClose={() => setShowHolmCopies(false)}
              onOpen={(copy) => {
                setShowHolmCopies(false);
                if (store.getState().nodes.length) setPendingOpen(copy);
                else replaceWith(copy);
              }}
            />
          )}`);
      source = once(source, /<header className="flex h-14[^\n]+/g,
        '<header className="holm-editor-header flex h-14 shrink-0 items-center justify-between border-b border-wire-border bg-white px-4">');
      source = once(source, /<span className="text-xs text-ink-soft">(?=\n +\{nodes\.length\})/g,
        '<span className="holm-card-count text-xs text-ink-soft">');
      return { contents: source, loader: 'tsx', resolveDir: join(root, 'components/editor') };
    });
    builder.onLoad({ filter: /[\\/]components[\\/]editor[\\/]menu\.tsx$/ }, async ({ path }) => {
      let source = await read(path);
      source = once(source, /^  align = "center",$/gm, '  align = "center",\n  onOpenChange,');
      source = once(source, /^  align\?: "start" \| "center" \| "end";$/gm,
        '  align?: "start" | "center" | "end";\n  onOpenChange?: (open: boolean) => void;');
      source = once(source, /<DropdownMenu.Root modal=\{false\}>/g,
        '<DropdownMenu.Root modal={false} onOpenChange={onOpenChange}>');
      return { contents: source, loader: 'tsx', resolveDir: join(root, 'components/editor') };
    });
    builder.onLoad({ filter: /[\\/]app[\\/]globals\.css$/ }, async ({ path }) => {
      const css = await postcss([tailwind({ base: root })]).process(await read(path) + `
@view-transition { navigation: auto; }
:root { --font-geist-sans: system-ui, sans-serif; --font-geist-mono: ui-monospace, monospace; }
@media (max-width: 767px) { .holm-card-count { display: none; } }
@media (max-width: 639px) { .holm-editor-header { padding-inline: .5rem; } }
`, { from: path });
      return { contents: css.css, loader: 'css', resolveDir: join(root, 'app') };
    });
  }
};

await rm('holm-out', { recursive: true, force: true });
await mkdir(web, { recursive: true });
for (const path of ['graphics', 'favicon.ico', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) {
  await cp(join('public', path), join(web, path), { recursive: true });
}
await cp('holm-build/index.html', join(web, 'index.html'));
await writeFile(join(web, 'manifest.webmanifest'), JSON.stringify({
  name: 'Wireflow', short_name: 'Wireflow', start_url: '/app', display: 'standalone',
  icons: [192, 512].map((size) => ({ src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png' }))
}) + '\n');

const client = await build({
  entryPoints: ['holm-build/editor.tsx'], outfile: join(web, 'editor.js'),
  bundle: true, format: 'esm', target: 'es2022', minify: true, jsx: 'automatic', metafile: true,
  plugins: [integration], define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_OFFLINE': '"on"' }
});
const api = await build({
  entryPoints: ['holm-build/api.ts'], outfile: 'holm-out/api/main.js',
  bundle: true, platform: 'neutral', format: 'esm', target: 'es2022', metafile: true
});

// Preserve dependency notices even for minified/inlined modules. Tailwind's CSS
// is assembled by PostCSS, so it is not an esbuild input of its own.
const packages = new Set(['tailwindcss']);
for (const path of [...Object.keys(client.metafile.inputs), ...Object.keys(api.metafile.inputs)]) {
  const pkg = path.match(/^(.+\/node_modules\/(?:@[^/]+\/)?[^/]+)\/|^(node_modules\/(?:@[^/]+\/)?[^/]+)\//);
  if (pkg) packages.add((pkg[1] || pkg[2]).replace(/^node_modules\//, ''));
}
const notices = [];
for (const pkg of [...packages].sort()) {
  const dir = join('node_modules', pkg);
  const files = (await readdir(dir)).filter((path) => /^(licen[cs]e|notice|copyright)(\.|$)/i.test(path)).sort();
  const { name, version, license } = JSON.parse(await read(join(dir, 'package.json')));
  // This exact npm release ships its MIT statement in README.md, not LICENSE.
  if (name === 'react-remove-scroll-bar' && version === '2.3.8' && !files.length) files.push('README.md');
  const licenses = await Promise.all(files.map((path) => read(join(dir, path))));
  if (!licenses.length) throw new Error(`Missing dependency notice: ${name} ${version}`);
  notices.push([`${name} ${version} (${license ?? 'see notices'})`, ...licenses].join('\n\n'));
}

// Reuse the original worker, but derive the cache key from this package's
// actual output. Private API routes are not in its precache or fetch rules.
const precache = (await readdir(web, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name !== 'index.html')
  .map((entry) => '/' + relative(resolve(web), resolve(entry.parentPath, entry.name)))
  .concat('/app').sort();
const hash = createHash('sha256');
for (const path of precache) hash.update(path + '\0').update(await readFile(join(web, path === '/app' ? 'index.html' : path)));
let worker = await read('scripts/sw-template.js');
// The runtime is unchanged; omit the upstream comment about the hosted assistant.
worker = once(worker, /^\/\* Wireflow's service worker[\s\S]*?\*\//g, '/* Upstream Wireflow service worker, scoped to the editor. */');
worker = once(worker, /"__VERSION__"/g, JSON.stringify(hash.update(worker).digest('hex').slice(0, 16)));
worker = once(worker, /__PRECACHE__/g, JSON.stringify(precache));
await writeFile(join(web, 'sw.js'), worker);

const noticesDir = join(web, 'licenses');
await mkdir(noticesDir, { recursive: true });
await cp('LICENSE', join(noticesDir, 'wireflow.txt'));
await writeFile(join(noticesDir, 'third-party.txt'), notices.join('\n\n---\n\n') + '\n');
