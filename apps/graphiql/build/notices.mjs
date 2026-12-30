// Keep notices for installed runtime dependencies with the bundled editor.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const permissive = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'CC0-1.0', 'Unlicense', 'Zlib', 'BlueOak-1.0.0', 'PSF-2.0']);
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const entries = [
  'The Codicon icon font bundled by Monaco is by Microsoft and contributors.\n' +
  'Source: https://github.com/microsoft/vscode-codicons\n' +
  'License: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). The font is unmodified.',
];
for (const [dir, entry] of Object.entries(lock.packages)) {
  if (!dir || entry.dev) continue;
  const { name, version, license } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const chosen = name === 'dompurify' && license === '(MPL-2.0 OR Apache-2.0)' ? 'Apache-2.0' : license;
  if (!permissive.has(chosen)) throw new Error(`Review license for ${name}@${version}: ${license}`);
  const notices = readdirSync(dir, { withFileTypes: true }).filter(file =>
    file.isFile() && /^(licen[cs]e|notice|thirdpartynotices|copying)(?:[.-]|$)/i.test(file.name),
  ).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
    .map(file => `--- ${file.name} ---\n${readFileSync(join(dir, file.name), 'utf8').trim()}`);
  entries.push([`${name}@${version} (${chosen})`, ...notices].join('\n'));
}
writeFileSync('dist/THIRD-PARTY-NOTICES.txt', entries.join('\n\n') + '\n');
