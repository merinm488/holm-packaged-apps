const fs = require('node:fs/promises')
const path = require('node:path')

// Retain full notices for packages included in browser JS or copied as assets.
module.exports = async function notices(stats, out, assetPackages) {
  const packages = new Set(assetPackages)
  function follow(module) {
    const root = module.resource?.match(/^(.*[/\\]node_modules[/\\](?:@[^/\\]+[/\\])?[^/\\]+)/)?.[1]
    if (root) packages.add(root)
    for (const child of module.modules ?? []) follow(child)
  }
  for (const module of stats.compilation.modules) follow(module)
  const sections = [], missing = []
  for (const dir of [...packages].sort()) {
    const { name, version, license } = JSON.parse(await fs.readFile(path.join(dir, 'package.json'), 'utf8'))
    if (!/^(?:MIT|BSD-[23]-Clause|ISC|Apache-2.0|OFL-1.1|0BSD|Unlicense|CC0-1.0|(MIT OR CC0-1.0))$/.test(license || '') && !(name === 'hack-font' && license === 'SEE LICENSE IN LICENSE.md')) {
      throw new Error(`Review distribution license for ${name}@${version}: ${license}`)
    }
    const noticeFiles = (await fs.readdir(dir, { withFileTypes: true })).filter(entry =>
      entry.isFile() && /^(licen[cs]e|copying|notice)([-_.].*)?$/i.test(entry.name))
    if (!noticeFiles.length) {
      missing.push(`${name}@${version}`)
      continue
    }
    const notices = await Promise.all(noticeFiles.map(entry => fs.readFile(path.join(dir, entry.name), 'utf8')))
    sections.push(`${name} ${version} — ${license}\n\n${notices.join('\n\n').trimEnd()}`)
  }
  if (missing.length) throw new Error(`Missing notice files: ${missing.join(', ')}`)
  const carbon = await fs.readFile('LICENSE', 'utf8')
  await fs.writeFile(out, ['Carbon — MIT\n\n' + carbon.trimEnd(), ...sections.sort()].join('\n\n----------------------------------------\n\n') + '\n')
}
