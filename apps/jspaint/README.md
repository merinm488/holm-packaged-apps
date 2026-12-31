# JS Paint

[JS Paint](https://github.com/1j01/jspaint) by Isaiah Odhner, MIT licensed. This package is not made or endorsed by the JS Paint project.

**Works on Holm:** classic Paint drawing and image editing, undo and redo, device files, browser recovery, and optional Holm sign-in with a private drawing library.

**Good to know**

- Anyone with the address can draw. Signed out, **File → Open**, **Save**, and **Save As** use your device. Browser recovery stays in that browser, whether or not you sign in.
- Use **Sign in** beside the menus to switch Open and Save to your private library on this Holm node. Other visitors cannot see your saved drawings. Use the account avatar to manage your sign-ins or sign out. Signing out switches back to device files without closing your canvas.
- Each server save creates a new PNG snapshot, even if you reuse its name. Server saves are limited to 1 MB and 16 megapixels (at most 8,192 pixels per side). Open shows your latest 100 snapshots; the package does not offer sharing or deletion. Sign out to save a larger file or choose another device format.
- Firebase collaboration, Imgur uploads, remote image URLs, speech recognition, Discord, YouTube effects, and live project news are left out. The package replaces the bundled Windows help with a short tip and leaves out the Classic Dark, Winter, and Occult themes. The Electron desktop app is not included.

**How it's done:** `build/holm.mjs` stages browser files from the pinned release and makes changes only in that copy. The overlay adds the account control and storage hooks; `overlay/api/main.js` uses Holm's per-member storage for PNGs and their names.

## Install on Holm

With a Holm node running and configured as the `local` peer, install the verified `1.1.0-holm.1` build:

```sh
holm @local app install \
  github.com/merinm488/holm-packaged-apps/jspaint@jspaint/v1.1.0-holm.1 \
  --host jspaint.holm.localhost
```

Holm downloads the finished app without rebuilding it. Open the URL reported by the installer. For a different node, replace `@local` and the hostname with that node's peer name and an available hostname. Omit `@jspaint/v1.1.0-holm.1` to use the version listed in the package index.

Sign-in requires a Holm sign-in provider configured for the app host. The node operator controls the stored PNGs and backups; the drawing library is not end-to-end encrypted.

## Build and test

From the repository root with Node 22 or newer, Git, and the Holm CLI:

```sh
node scripts/check.mjs jspaint
node scripts/build.mjs jspaint
holm app validate dist/jspaint --spec-v1
holm license show
# After reviewing the license:
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs jspaint
```

See [the packaging guide](../../docs/packaging.md) for disposable-node setup.
