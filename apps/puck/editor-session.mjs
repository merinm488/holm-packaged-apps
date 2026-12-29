// Only for the disposable node started by scripts/node.sh.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export function editorSession() {
  const cwd = fileURLToPath(new URL('../../', import.meta.url))
  const run = (...args) => execFileSync('bash', ['scripts/node.sh', 'cli', 'test', ...args], { cwd, encoding: 'utf8' }).trim()
  const email = 'puck-editor@test.local'
  run('create-user', '--email', email, '--name', 'Sam Rivera', '--role', 'admin')
  return run('create-session', '--address', email, '--host', 'puck.holm.localhost')
}
