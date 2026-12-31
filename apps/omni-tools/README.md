# OmniTools for Holm

An independent package of [OmniTools v0.7.0](https://github.com/iib0011/omni-tools/tree/v0.7.0) (MIT). The build uses aliases and build-output configuration; it does not edit upstream source.

[Try the live demo](https://mer-omni-tools.fazt.sh/).

## What works

- Use available tools without an account, including text and list transformations, JSON and CSV tools, QR generation, image editing, and several PDF utilities. Monaco and the PDF form worker are served locally.
- The Holm account button offers **Sign in** or **Sign out** and shows the signed-in member's Holm avatar. Sign-in requires a provider configured for the app host. The app does not contact a provider until you choose to sign in.
- Favorites sync across devices signed in to the same account on the same OmniTools site. Signing in does not import browser-local favorites; signing out restores them. An account can save up to 512 favorites. Other members cannot read them through the app. The node operator controls the node and its backups. Tool inputs, files, and results stay in the browser; theme and language are not synced.

## What differs or doesn't work

- Audio and video tools, FFmpeg-dependent image resize and rotation, AI background removal, OCR, Ghostscript PDF compression and protection, and the full PDF editor are not included. They use non-permissive runtimes or remote assets that this package does not bundle. PDF form editing is still available.
- HEIC requires native decoding in the browser; otherwise convert the file on your device first. Not every PDF or image format is covered by browser testing.
- The navbar uses local icons and leaves out upstream's GitHub star embed, Discord, and translation links. Other Iconify glyphs are replaced with bundled Material icons. Runtime network permissions are limited to the app's own host.

## Install on Holm

With your Holm node configured as the `local` peer, install the prebuilt release:

```sh
holm @local app install \
  github.com/merinm488/holm-packaged-apps/omni-tools@omni-tools/v0.7.0-holm.1 \
  --host omni-tools.holm.localhost
```

No local build is needed. Replace the peer and hostname to install on another node, and open the URL Holm reports. Use the explicit tag to pin this release, or omit `@omni-tools/v0.7.0-holm.1` to install the version listed in the catalog on `main`.

## Build and test

From the repository root, with Node 22 or newer and the Holm CLI:

```sh
node scripts/check.mjs omni-tools
node scripts/build.mjs omni-tools
holm app validate dist/omni-tools --spec-v1
```

After reviewing `holm license show`, opt in to a disposable node and run the Chromium checks:

```sh
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs omni-tools
```

See [the packaging guide](../../docs/packaging.md) for local deployment from source.
