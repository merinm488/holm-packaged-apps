# Puck

[Puck](https://github.com/puckeditor/puck) by the Puck Contributors, MIT licensed. This package is not made or endorsed by the Puck project.

**Works on Holm:** visual drag-and-drop editing, example pages, heading checks, Holm sign-in, saving drafts, and publishing pages.

**Good to know**

- Anyone with the address can view published pages and try the editor. Open `/edit` for the home page or add `/edit` to a page's path, then use the bottom-left avatar to sign in.
- Only Holm app admins can save drafts or publish. Drafts are shared among admins and aren't visible to other visitors. Choose **Save draft** in the avatar menu to keep a change private, or **Publish** to make it public.
- If another admin saves first, reload before trying again. The app doesn't merge edits or keep publishing history. Saving needs a sign-in provider configured on the node.
- Example images and fonts are served locally. Image fields only load files from the same site. Media uploads, Puck AI, Puck Cloud integration, and server-side rendering are left out.

**How it's done:** The [Holm wrapper](build/wrapper/) in this repository integrates the original Puck `v0.24.2` editor and demo without changing upstream source. The [Holm API](overlay/api/main.js) checks sign-in and stores drafts and published pages on the node.

## Install on Holm

With a Holm node running and configured as the `local` peer, install the prebuilt release from the catalog:

```sh
holm @local app install \
  github.com/merinm488/holm-packaged-apps/puck \
  --host puck.holm.localhost
```

Holm downloads the finished app without rebuilding it. Open the URL reported by the installer, or go to `/edit` to try the editor. Saving and publishing require a configured Holm sign-in provider and app admin access. For a different node, replace `@local` and the hostname with that node's peer name and an available hostname. To pin **0.24.2-holm.2**, append `@puck/v0.24.2-holm.2` to the package address.

The page JSON request limit for saving or publishing is 128 KiB. Node operators control the storage and backups; drafts are not end-to-end encrypted.

## Build and test

From the repository root with Node 22 or newer, Git, and the Holm CLI:

```sh
node scripts/check.mjs puck
node scripts/build.mjs puck
holm app validate dist/puck --spec-v1
holm license show
# After reviewing the license:
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs puck
```

Release `0.24.2-holm.2` serves `/assets/third-party-notices.txt` for bundled code, alongside the Inter font notice at `/assets/Inter-OFL.txt`. See [the packaging guide](../../docs/packaging.md) for disposable-node setup.
