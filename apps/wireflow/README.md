# Wireflow for Holm

**[Open Wireflow](https://mer-wireflow.fazt.sh/)** to start editing. You don’t need an account. To keep a private copy on Holm, open the avatar menu next to **Export JSON**, sign in, then choose **Save**.

An independent package of [Wireflow](https://github.com/vanila-io/wireflow) by the Vanila Team and contributors (MIT). Upstream has no numbered release, so the recipe pins the editor and templates to commit `8080d2ffed17b4119f505699fb53cd1375da3fec` rather than following `main`.

## What works

- Create wireframes, connect cards, import/export JSON, export images, and autosave to the current browser without an account. The upstream service worker lets `/app` reopen offline after its first successful load.
- The avatar beside **Export JSON** opens the account menu. It shows a generic icon when signed out and uses the Holm-served profile picture when available. Sign-in is optional.
- **Avatar → Save** makes a named private copy only when you submit the form. Use **Saved items** to reopen or delete a copy. Copies are not live sync or shared projects. Other sessions for the same member can open them; other members cannot. Signing in does not upload the browser draft. Signing out hides the private library but leaves the browser canvas and local storage intact. Use separate browser profiles on shared devices.
- The editor accepts diagrams up to 5 MiB; the node can impose a smaller request or storage limit. If a save fails, your browser draft remains and you can export it to a file.

## What is left out

The package opens directly in the editor, not the marketing site. That removes the hosted sponsor and stars feeds, analytics, Ghost proxy, and cloud upload endpoint. The Anthropic assistant is not bundled. Template images are served locally and the editor uses system fonts. The app does not need to fetch code from GitHub at runtime.

The build follows the portfolio's wrapper/overlay layout. It bundles the original editor and adds small, checked build hooks for the avatar and the copy dialog without changing upstream tracked files. The package serves the upstream MIT license and dependency notices under `/licenses/`.

## Install on Holm

With a Holm node running and configured as the `local` peer, install the verified `0.1.0-holm.1` build:

```sh
holm @local app install \
  github.com/merinm488/holm-packaged-apps/wireflow@wireflow/v0.1.0-holm.1 \
  --host wireflow.holm.localhost
```

Holm downloads the finished app without rebuilding it. Open the URL reported by the installer. For a different node, replace `@local` and the hostname with that node's peer name and an available hostname. Omit `@wireflow/v0.1.0-holm.1` to use the version listed in the package index.

## Build and test a local copy

The live editor is already deployed. These commands are for contributors who want to build the package and run the browser tests without touching the live app. Run them from the portfolio root with Node 22. Read the Holm usage license before opting in to the disposable, loopback-only test node:

```sh
node scripts/check.mjs wireflow
node scripts/build.mjs wireflow
holm app validate dist/wireflow --spec-v1
holm license show
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs wireflow
```

The browser test checks a connected diagram and its JSON export, offline reload, avatar and optional sign-in, explicit private save, access from a separate session of the same member, isolation from another member, sign-out, deletion, and automatic requests to outside servers. No public deployment is needed.
