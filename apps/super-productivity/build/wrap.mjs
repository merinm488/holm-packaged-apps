// Add the package UI to generated HTML, then regenerate the Angular worker's
// integrity manifest against those final bytes (not against upstream sources).
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const web = 'dist/browser';
const path = web + '/index.html';
const html = readFileSync(path, 'utf8');
if (html.split('</head>').length !== 2) throw new Error('Cannot locate the web build head');
// Holm's sign-in pages opt in to same-origin view transitions. Put the opt-in
// in the document itself, before deferred app styles, for the login return.
writeFileSync(path, html
  .replace('<head>', '<head><style>@view-transition { navigation: auto; }</style>')
  .replace('</head>', '<link rel="stylesheet" href="/holm-account.css"><script type="module" src="/holm-account.js"></script></head>'));
for (const file of ['holm-account.js', 'holm-account.css']) copyFileSync('.holm-build/' + file, web + '/' + file);
// Drop development fixtures and an optional photo without a packaged license.
for (const name of ['create-test-plugin-zip.js', 'example-plugin-exec-action.js', 'test-plugin.zip', 'bg']) {
  rmSync(web + '/assets/' + name, { force: true, recursive: true });
}
mkdirSync(web + '/assets/illu', { recursive: true });
for (const name of ['horizon.svg', 'horizon-dark.svg']) copyFileSync('.holm-build/' + name, web + '/assets/illu/' + name);
const enPath = web + '/assets/i18n/en.json';
const en = JSON.parse(readFileSync(enPath, 'utf8'));
const holm = JSON.parse(readFileSync('.holm-build/holm-sync-en.json', 'utf8'));
en.F.SYNC.FORM.HOLM = holm.sync;
en.WW.EMPTY_HINT_TODAY = holm.todayHint;
writeFileSync(enPath, JSON.stringify(en));
const config = JSON.parse(readFileSync('ngsw-config.json', 'utf8'));
config.assetGroups = config.assetGroups.filter((group) => !group.resources.urls);
delete config.dataGroups;
config.navigationUrls = ['/**', '!/**/*.*', '!/auth/**', '!/_holm/**', '!/api/**'];
writeFileSync('.holm-build/ngsw-config.json', JSON.stringify(config));
execFileSync('node_modules/.bin/ngsw-config', [web, '.holm-build/ngsw-config.json', '/'], { stdio: 'inherit' });
