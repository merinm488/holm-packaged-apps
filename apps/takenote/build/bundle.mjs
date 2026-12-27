// Build the upstream client entry with Holm integration aliases. No upstream file is edited.
import { createRequire } from 'node:module'
import { copyFile, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const local = (file) => path.join(root, '.holm-build', file)
const upstream = createRequire(path.join(root, 'package.json'))
const tooling = createRequire(local('tooling/package.json'))
const { build } = tooling('esbuild')
const sass = tooling('sass')

const out = path.join(root, 'holm-web')
await rm(out, { recursive: true, force: true })
const result = await build({
  entryPoints: ['src/client/index.tsx'],
  absWorkingDir: root,
  outdir: path.join(out, 'assets'),
  publicPath: '/assets',
  entryNames: '[name]-[hash]',
  assetNames: '[name]-[hash]',
  bundle: true,
  minify: true,
  metafile: true,
  legalComments: 'linked',
  platform: 'browser',
  target: 'es2020',
  inject: [local('polyfills.mjs')],
  alias: {
    '@/sagas': local('sagas.ts'),
    '@/slices/sync': local('sync.ts'),
    '@/components/LandingPage': local('account.tsx'),
    '@/router/PublicRoute': local('landing-route.tsx'),
    '@/containers/AppSidebar': local('account.tsx'),
    '@/components/LastSyncedNotification': local('status.tsx'),
    'react-markdown': local('markdown.tsx'),
    'upstream-markdown': upstream.resolve('react-markdown'),
    '@': path.join(root, 'src/client'),
    '@resources': path.join(root, 'src/resources'),
    stream: 'stream-browserify',
    path: 'path-browserify',
  },
  define: {
    global: 'globalThis',
    'process.env.NODE_ENV': '"production"',
    'process.env.DEMO': 'false',
  },
  loader: { '.svg': 'file', '.png': 'file', '.jpg': 'file', '.gif': 'file', '.woff': 'file', '.woff2': 'file' },
  plugins: [{
    name: 'dart-sass',
    setup(builder) {
      builder.onLoad({ filter: /\.scss$/ }, ({ path: file }) => ({
        contents: sass.renderSync({ file }).css.toString(),
        loader: 'css',
        resolveDir: path.dirname(file),
      }))
    },
  }],
})

const entry = Object.entries(result.metafile.outputs).find(([file, info]) => file.endsWith('.js') && info.entryPoint)
if (!entry?.[1].cssBundle) throw new Error('Expected client JS and CSS bundles')
const url = (file) => '/' + path.relative(out, file).split(path.sep).join('/')
// Both React Helmet pages set the upstream site's canonical URL. Adapt the built output only.
const js = await readFile(entry[0], 'utf8')
const canonical = '"https://takenote.dev"'
if (js.split(canonical).length !== 3) throw new Error('Expected two upstream canonical URLs in the bundle')
await writeFile(entry[0], js.replaceAll(canonical, 'window.location.origin'))

await writeFile(path.join(out, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>TakeNote</title><link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="${url(entry[1].cssBundle)}"></head>
<body><div id="root"></div><div id="context-menu"></div><script defer src="${url(entry[0])}"></script></body></html>
`)
await copyFile('public/favicon.ico', path.join(out, 'favicon.ico'))
