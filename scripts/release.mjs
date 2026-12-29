#!/usr/bin/env node
// Prepare one built app as a local version tag and update the catalog. Never pushes.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ROOT, digest, index as catalog, listing, recipe, sha256, walk } from './recipes.mjs'

const [app, ...flags] = process.argv.slice(2)
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(app || '') || flags.length) throw new Error('usage: node scripts/release.mjs <app>')
const git = (args, options = {}) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', ...options }).trim()
const dir = join(ROOT, 'dist', app)
const config = JSON.parse(readFileSync(join(dir, 'holm.json'), 'utf8'))
const { version } = recipe(app)
if (config.name !== app || config.version !== version) throw new Error('Build this package again before preparing its release')
const tag = `${app}/v${version}`
if (git(['tag', '--list', tag])) throw new Error(`${tag} already exists; a released version must not change`)

const files = walk(dir).filter((file) => !file.split('/').some((part, i) => (part.startsWith('.') && !(i === 0 && part === '.well-known')) || part === 'node_modules') && !file.endsWith('.log') && file !== 'publish.exclude')
files.sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
let size = 0
const manifest = files.map((file) => {
  const bytes = readFileSync(join(dir, file))
  size += bytes.length
  return `${sha256(bytes).toString('hex')}  ${file}\n`
}).join('')
const h1 = 'h1:' + sha256(manifest).toString('base64')
const entry = { name: app, path: app, version, tag, h1, recipe: digest(app), files: files.length, size, ...listing(app) }
const index = catalog()
index.apps = [...index.apps.filter((item) => item.name !== app), entry].sort((a, b) => a.name.localeCompare(b.name))

const temp = mkdtempSync(join(tmpdir(), 'holm-release-'))
try {
  const env = { ...process.env, GIT_INDEX_FILE: join(temp, 'index'), GIT_WORK_TREE: dir, GIT_DIR: git(['rev-parse', '--absolute-git-dir']) }
  git(['-c', 'core.autocrlf=false', 'add', '-f', '--pathspec-from-file=-', '--pathspec-file-nul'], { cwd: dir, env: { ...env, GIT_LITERAL_PATHSPECS: '1' }, input: files.join('\0') + '\0' })
  const subtree = git(['write-tree'], { env })
  const tree = git(['mktree'], { input: `040000 tree ${subtree}\t${app}\n` })
  const commit = git(['commit-tree', tree, '-m', `${config.title} ${version}`])
  git(['tag', tag, commit])
  writeFileSync(join(ROOT, 'index.json'), JSON.stringify(index, null, 2) + '\n')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
console.log(`Prepared ${tag} (${files.length} files, ${h1}). Nothing was pushed.`)
