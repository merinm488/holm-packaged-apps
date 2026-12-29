import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { checkUpstreamPin, releases } from './recipes.mjs'

function upstream(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'holm-upstream-test-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', '-c', 'commit.gpgSign=false', '-c', 'tag.gpgSign=false', ...args], { cwd, encoding: 'utf8' }).trim()
  git('init', '-q')
  git('commit', '-qm', 'First snapshot', '--allow-empty')
  const first = git('rev-parse', 'HEAD')
  git('commit', '-qm', 'Second snapshot', '--allow-empty')
  return { git, repo: pathToFileURL(cwd).href, first, latest: git('rev-parse', 'HEAD') }
}

test('an untagged upstream can pin a fetchable commit even after its branch advances', (t) => {
  const { repo, git, first } = upstream(t)
  assert.deepEqual(releases(repo), [])
  assert.doesNotThrow(() => checkUpstreamPin({ repo, commit: first }))
  git('tag', 'snapshot')
  assert.doesNotThrow(() => checkUpstreamPin({ repo, commit: first }))
  assert.throws(() => checkUpstreamPin({ repo, tag: 'snapshot', commit: first }), /not a numbered release/)
})

test('commit-only pins reject branch names, short hashes, and missing commits', (t) => {
  const { repo, first } = upstream(t)
  for (const commit of ['main', first.slice(0, 12)]) {
    assert.throws(() => checkUpstreamPin({ repo, commit }), /full 40-character/)
  }
  assert.throws(() => checkUpstreamPin({ repo, commit: 'f'.repeat(40) }), /cannot verify pinned commit/)
})

test('numbered tags still require a matching commit, including annotated tags', (t) => {
  const { repo, git, first, latest } = upstream(t)
  git('tag', 'v1.0.0', first)
  git('tag', '-a', 'v1.1.0', '-m', 'Version 1.1.0', latest)
  assert.doesNotThrow(() => checkUpstreamPin({ repo, tag: 'v1.0.0', commit: first }))
  assert.doesNotThrow(() => checkUpstreamPin({ repo, tag: 'v1.1.0', commit: latest }))
  assert.throws(() => checkUpstreamPin({ repo, tag: 'v1.1.0', commit: first }), /must be the commit/)
  assert.throws(() => checkUpstreamPin({ repo, commit: latest }), /tag.*required/)
})
