# TakeNote

[TakeNote](https://github.com/taniarascia/takenote/tree/v0.7.2) by Tania Rascia and contributors, MIT licensed. This package is not made or endorsed by the TakeNote project.

**Works on Holm:** sign-in, plain-text editing with Markdown preview, search, categories, favorites, autosave, and Markdown downloads.

**Good to know**

- Anyone can view the landing page. Sign in from the avatar menu to open your notes. Each member has a separate workspace on the Holm node. Notes are available on other devices signed into the same account, but are not end-to-end encrypted. Editor preferences stay in the browser.
- If another tab or device saves first, the older tab cannot overwrite it. Download your unsaved notes before reloading. You can also download notes from **Settings → Data management**.
- There is no GitHub repository sync, automatic import from an existing GitHub or demo workspace, offline editing, sharing, or live collaboration. Markdown images show alt text instead of loading the image. The app does not automatically contact other servers.
- One workspace holds up to 1,000 notes, 200 categories, and 512 KiB of data. Each note can contain up to 128 KiB of text. Node quotas may also apply.

**How it's done:** `build/bundle.mjs` builds the pinned TakeNote release without editing upstream source. Build aliases replace GitHub sign-in and sync with Holm integration, and `overlay/api/main.js` saves notes and categories in member-private storage.

## Install on Holm

With a Holm node running and configured as the `local` peer, install the verified `0.7.2-holm.1` build:

```sh
holm @local app install \
  github.com/merinm488/holm-packaged-apps/takenote@takenote/v0.7.2-holm.1 \
  --host takenote.holm.localhost
```

Holm downloads the finished app from the Git tag; no build runs on the node. Open the local app URL reported by the installer. If you're using a different node, replace `@local` and the hostname with that node's peer name and an available hostname.

A Holm sign-in provider must be configured for the app host. Omit `@takenote/v0.7.2-holm.1` to install the catalog version. Node operators control the storage and backups.

## Build and test

From the repository root with Node 22 or newer, Git, and the Holm CLI:

```sh
node scripts/check.mjs takenote
node scripts/build.mjs takenote
holm app validate dist/takenote --spec-v1
holm license show
# After reviewing the license:
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs takenote
```

See [the packaging guide](../../docs/packaging.md) for disposable-node setup.
