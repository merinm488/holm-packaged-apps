// What every script needs to know about the recipes in apps/.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'

export const ROOT = new URL('..', import.meta.url).pathname
export const LICENSES = ['MIT', 'MIT-0', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'Unlicense', 'CC0-1.0', 'Zlib', 'BSL-1.0']
export const at = (...path) => join(ROOT, ...path)
export const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
export const sha256 = (data) => createHash('sha256').update(data).digest()
export const apps = () => readdirSync(at('apps')).filter((name) => existsSync(at('apps', name, 'recipe.json'))).sort()
export const recipe = (app) => json(at('apps', app, 'recipe.json'))
export const index = () => (existsSync(at('index.json')) ? json(at('index.json')) : { schema: 1, repository: 'github.com/merinm488/holm-packaged-apps', apps: [] })
export const tests = (app) => (existsSync(at('apps', app, 'test')) ? readdirSync(at('apps', app, 'test')).filter((f) => f.endsWith('.mjs')).sort() : [])

export const walk = (dir, base = dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = join(dir, entry.name)
  return entry.isDirectory() ? walk(full, base) : [relative(base, full)]
}).sort() : [])

// A fingerprint of everything that goes into the package. If it changes after a release, the
// version has to change too.
export const digest = (app) => sha256(['recipe.json', ...walk(at('apps', app, 'build')).map((f) => `build/${f}`), ...walk(at('apps', app, 'overlay')).map((f) => `overlay/${f}`)]
  .map((f) => `${sha256(readFileSync(at('apps', app, f))).toString('hex')}  ${f}\n`).join('')).toString('hex').slice(0, 16)

// Release tags of a GitHub repository, newest first, each with the commit it points to.
export function releases(repo) {
  const tags = new Map()
  const output = execFileSync('git', ['ls-remote', '--tags', '--', repo], { encoding: 'utf8' }).trim()
  if (!output) return []
  for (const line of output.split('\n')) {
    const [commit, ref] = line.split('\t'), name = ref.replace('refs/tags/', '').replace('^{}', '')
    tags.set(name, commit) // an annotated tag is listed twice; the second line is the real commit
  }
  const parts = (tag) => tag.match(/(\d+)\.(\d+)(?:\.(\d+))?$/)?.slice(1).map((n) => +(n || 0))
  return [...tags].map(([tag, commit]) => ({ tag, commit, parts: parts(tag) })).filter((t) => t.parts)
    .sort((a, b) => b.parts[0] - a.parts[0] || b.parts[1] - a.parts[1] || b.parts[2] - a.parts[2])
}
export const versionOf = (tag) => `${tag.match(/(\d+)\.(\d+)(?:\.(\d+))?$/).slice(1).map((n) => +(n || 0)).join('.')}`

export function checkUpstreamPin({ repo, tag, commit }) {
  if (typeof commit !== 'string' || !/^[0-9a-f]{40}$/.test(commit)) throw new Error('"upstream.commit" must be a full 40-character Git commit SHA')
  const numbered = releases(repo)
  if (tag !== undefined) {
    const release = numbered.find((r) => r.tag === tag)
    if (!release) throw new Error(`upstream tag ${JSON.stringify(tag)} is not a numbered release tag in ${repo}`)
    if (release.commit !== commit) throw new Error(`"upstream.commit" must be the commit ${tag} points to: ${release.commit}`)
    return
  }
  if (numbered.length) throw new Error('"upstream.tag" is required when upstream has numbered release tags')

  // Check that the exact commit is fetchable from the declared upstream, without
  // touching work/ or following a moving branch. Avoid downloading file contents.
  const cwd = mkdtempSync(join(tmpdir(), 'holm-pin-'))
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  try {
    git('init', '--quiet')
    git('fetch', '--quiet', '--depth=1', '--filter=tree:0', '--no-tags', '--', repo, commit)
    if (git('rev-parse', '--verify', 'FETCH_HEAD^{commit}') !== commit) throw new Error('fetched a different commit')
  } catch (error) {
    throw new Error(`cannot verify pinned commit ${commit} from ${repo}: ${error.stderr?.trim() || error.message}`)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}

const shortHash = (file) => sha256(readFileSync(file)).toString('hex').slice(0, 12)
const pngSize = (file) => { const b = readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)] }

// A store icon: one black path in a 24 by 24 frame, the form `holm app identity symbol` writes.
export function symbol(app) {
  const file = at('apps', app, 'listing', 'symbol.svg')
  const match = existsSync(file) && /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 24 24"><path d="([MLHVCSQTAZ0-9. -]{1,8000})" fill="#000000" fill-rule="nonzero"\/><\/svg>\n$/.exec(readFileSync(file, 'utf8'))
  return match ? match[1] : null
}

// What a store shows. The same shape as the listings in holmhq/unofficial-apps, plus who made
// the original: this repository makes the package, not the upstream app.
export function listing(app) {
  const { title, description, themeColor, upstream } = recipe(app), dir = at('apps', app, 'listing'), data = json(join(dir, 'listing.json'))
  return {
    title, themeColor, symbol: symbol(app), maker: 'Merin Mathew', packaged: true,
    original: { name: upstream.name, maker: upstream.maker, url: upstream.repo, release: upstream.tag ?? upstream.commit, license: upstream.license },
    subtitle: data.subtitle, category: data.category, featured: data.featured === true, description: data.description || description, access: data.access || '', whatsNew: data.whatsNew || '',
    screenshots: (data.screenshots || []).map(({ file, alt }) => {
      const [width, height] = pngSize(join(dir, file))
      return { path: `apps/${app}/listing/${file}`, alt, width, height, hash: shortHash(join(dir, file)), size: statSync(join(dir, file)).size }
    }),
  }
}
