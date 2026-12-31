// Compile the pinned source as a browser app; the Next.js server and pages are not shipped.
const fs = require('node:fs/promises')
const path = require('node:path')
const { createRequire } = require('node:module')
const root = process.cwd()
const here = (...p) => path.join(__dirname, ...p)
const upstream = createRequire(path.join(root, 'package.json'))
const tooling = createRequire(here('tooling/package.json'))
const webpack = tooling('webpack')
const out = path.join(root, 'holm-web')
const resolveSource = from => path.join(root, from)

// Redirect only the imports of these source modules, not similarly named files.
const replacements = {
  'components/AuthContext.js': 'account.jsx',
  'components/LoginButton.js': 'login.jsx',
  'components/Footer.js': 'footer.jsx',
  'components/Announcement.js': 'empty.mjs',
  'components/Meta.js': 'meta.jsx',
  'components/ShareMenu.js': 'empty.mjs',
  'components/CopyMenu.js': 'copy.jsx',
  'components/SnippetToolbar.js': 'save.jsx',
  'components/ImagePicker.js': 'image.jsx',
  'lib/api.js': 'empty.mjs',
  'lib/routing.js': 'routing.mjs',
}

async function main() {
  await fs.rm(out, { recursive: true, force: true })
  const compiler = webpack({
    mode: 'production', context: root, target: ['web', 'es2020'], devtool: false,
    entry: here('main.jsx'),
    output: { path: out, filename: 'assets/[name]-[contenthash].js', chunkFilename: 'assets/[id]-[contenthash].js', publicPath: '/' },
    resolve: {
      extensions: ['.jsx', '...'],
      alias: {
        'next/dynamic$': here('dynamic.jsx'),
        'dropperx$': here('drop.jsx'),
        'tohash$': here('lookup.cjs'),
        'toggle-selection$': here('selection.cjs'),
        upstream: root,
      },
    },
    module: { rules: [{
      test: /\.(?:jsx|js)$/,
      include: [resolveSource('components'), resolveSource('lib'), here()],
      exclude: /node_modules/,
      use: { loader: tooling.resolve('babel-loader'), options: {
        babelrc: false, configFile: false,
        plugins: [upstream.resolve('styled-jsx/babel'), [tooling.resolve('@babel/plugin-transform-react-jsx'), { runtime: 'classic' }]],
      } },
    }] },
    performance: { hints: false },
  })
  // Webpack's context modules keep upstream's dynamic language loaders working.
  // Limit the recursive CodeMirror context to mode entry points, not mode tests.
  new webpack.ContextReplacementPlugin(/[/\\]codemirror[/\\]mode$/, /^\.\/([^/]+)\/\1$/).apply(compiler)
  new webpack.NormalModuleReplacementPlugin(/^\./, resource => {
    const absolute = path.resolve(resource.context, resource.request)
    const key = path.relative(root, path.extname(absolute) ? absolute : absolute + '.js')
    if (Object.hasOwn(replacements, key)) resource.request = here(replacements[key])
  }).apply(compiler)
  const stats = await new Promise((resolve, reject) => compiler.run((error, stats) =>
    compiler.close(closeError => error || closeError ? reject(error || closeError) : resolve(stats))))
  if (stats.hasErrors() || stats.hasWarnings()) throw new Error(stats.toString({ all: false, errors: true, warnings: true, errorDetails: true }))
  const { entrypoints } = stats.toJson({ all: false, entrypoints: true })

  const web = (...p) => path.join(out, ...p)
  await fs.mkdir(web('static/svg'), { recursive: true })
  await fs.cp(resolveSource('public/static/presets'), web('static/presets'), { recursive: true })
  await fs.copyFile(resolveSource('public/static/svg/person.svg'), web('static/svg/person.svg'))
  await fs.copyFile(resolveSource('public/favicon.ico'), web('favicon.ico'))
  const cm = path.dirname(upstream.resolve('codemirror/package.json'))
  await fs.copyFile(path.join(cm, 'lib/codemirror.css'), web('static/codemirror.css'))
  const themes = ['seti', '3024-night', 'blackboard', 'base16-dark', 'base16-light', 'cobalt', 'dracula', 'duotone-dark', 'hopscotch', 'lucario', 'material', 'monokai', 'oceanic-next', 'panda-syntax', 'paraiso-dark', 'solarized', 'twilight', 'yeti', 'zenburn']
  const styles = [
    ...themes.map(theme => path.join(cm, 'theme', theme + '.css')),
    ...['one-light', 'one-dark', 'verminal', 'night-owl', 'nord', 'synthwave-84'].map(theme => resolveSource('public/static/themes/' + theme + '.min.css')),
  ]
  await fs.writeFile(web('static/themes.css'), (await Promise.all(styles.map(file => fs.readFile(file, 'utf8')))).join('\n'))
  await fs.mkdir(web('static/fonts'), { recursive: true })
  const hack = path.dirname(tooling.resolve('hack-font/package.json'))
  const fira = path.join(here('tooling/node_modules/@fontsource/fira-code'))
  await fs.copyFile(path.join(hack, 'build/web/fonts/hack-regular.woff2'), web('static/fonts/hack.woff2'))
  await fs.copyFile(path.join(fira, 'files/fira-code-latin-400-normal.woff2'), web('static/fonts/fira-code.woff2'))
  await fs.copyFile(here('shell.css'), web('static/holm.css'))
  await fs.writeFile(web('index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Carbon</title><meta name="description" content="Create and export images of your source code.">
<link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="/static/holm.css">
<link rel="stylesheet" href="/static/codemirror.css"><link rel="stylesheet" href="/static/themes.css">
${entrypoints.main.assets.map(({ name }) => `<script defer src="/${name}"></script>`).join('')}
</head><body><div id="root"></div></body></html>
`)
  await require(here('notices.cjs'))(stats, web('licenses.txt'), [cm, hack, fira])
}

main().catch(error => { console.error(error); process.exitCode = 1 })
