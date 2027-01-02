import { cpSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';

const stage = resolve('.holm-www');
const app = resolve('apps/www');
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage);
for (const name of ['src', 'public', 'tsconfig.json', 'next-env.d.ts', 'package.json', '.env']) {
  cpSync(join(app, name), join(stage, name), { recursive: true });
}
for (const [from, to] of [
  ['next.config.cjs', 'next.config.js'], ['editor.jsx', 'holm-editor.jsx'],
  ['editor.css', 'holm-editor.module.css'], ['no-analytics.js', 'holm-no-analytics.js'],
  ['toolbar.jsx', 'holm-toolbar.jsx'], ['file-menu.jsx', 'holm-file-menu.jsx'], ['ui.js', 'holm-ui.js'],
]) cpSync('.holm-' + from, join(stage, to));
symlinkSync(join(app, 'node_modules'), join(stage, 'node_modules'), 'dir');

const require = createRequire(join(app, 'package.json'));
const fromLoader = createRequire(require.resolve('@monaco-editor/react'));
const monaco = dirname(realpathSync(fromLoader.resolve('monaco-editor/package.json')));
execFileSync(process.execPath, [require.resolve('next/dist/bin/next'), 'build', '--webpack'], {
  cwd: stage, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production' },
});

const out = join(stage, 'out');
// Holm's auth pages opt in to same-origin navigation transitions. Match them
// on the built editor page so returning from sign-in completes the transition.
const editorPage = join(out, 'editor.html');
const html = readFileSync(editorPage, 'utf8');
if (html.split('</head>').length !== 2) throw new Error('Expected exactly one editor </head>');
writeFileSync(editorPage, html.replace('</head>', '<style>@view-transition{navigation:auto}</style></head>'));

const notices = join(stage, 'notices');
mkdirSync(notices);
cpSync(join(monaco, 'min/vs'), join(out, 'monaco/vs'), { recursive: true, filter: p => !p.endsWith('.map') });
for (const name of ['LICENSE', 'ThirdPartyNotices.txt']) cpSync(join(monaco, name), join(notices, 'monaco-' + name));

// Localize resources and update the privacy notice in the build output only.
// Fail if a pinned replacement disappears, and let the recipe reject leftovers.
const swaps = new Map([
  ['https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.52.2/min/vs', '/monaco/vs'],
  ['https://cdn.jsdelivr.net/npm/monaco-editor@0.55.1/min/vs', '/monaco/vs'],
  ['https://todiagram.com/logo.svg', '/assets/todiagram_logo.png'],
  ['Your data is processed locally on your device.', 'Editing and graphing happen in your browser. Saved documents and autosaved edits are stored on your Holm node.'],
  ...['KKBpWVR', 'rNrVyWP', 'QWBbpqx'].map(id => [
    'https://codepen.io/AykutSarac/embed/' + id + '?default-tab=html%2Cresult', '/external-demo.html',
  ]),
]);
const found = new Set();
for (const rel of readdirSync(out, { recursive: true })) {
  if (!/\.(js|html)$/.test(rel)) continue;
  const file = join(out, rel);
  const before = readFileSync(file, 'utf8');
  let after = before;
  for (const [old, replacement] of swaps) if (after.includes(old)) {
    after = after.replaceAll(old, replacement);
    found.add(old);
  }
  if (after !== before) writeFileSync(file, after);
}
for (const value of swaps.keys()) {
  if (!value.includes('cdn.jsdelivr.net') && !found.has(value)) throw new Error('Missing expected build-output text: ' + value);
}
writeFileSync(join(out, 'external-demo.html'), '<!doctype html><meta charset="utf-8"><title>External demo</title><p>External demos are not loaded in this Holm package. <a href="https://jsoncrack.com/docs" target="_blank" rel="noopener noreferrer">See the upstream examples</a>.</p>');
