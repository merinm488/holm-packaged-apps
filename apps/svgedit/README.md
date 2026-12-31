# SVG-Edit for Holm

An independent package of [SVG-Edit v7.5.0](https://github.com/SVG-Edit/svgedit/releases/tag/v7.5.0) (MIT). It builds the original release without modifying its source.

## Use it

- Anyone with the app address can draw and use SVG-Edit's device-file actions. No sign-in is needed for local editing or downloads.
- The top-right avatar opens the account menu. Sign in to see your avatar, Account and Sign out, and to open or save drawings on the node.
- **Save** creates a new drawing unless you have a Holm drawing open. It then updates that drawing. If another tab saves first, you'll get a conflict instead of overwriting its changes. Use **Save a copy** to keep your edits separately.
- Only the signed-in owner can list, read, or update their drawings through the app. They're stored as SVG text in Holm's member-scoped document store and aren't published at public SVG URLs. The node operator controls the storage and backups; the library is not end-to-end encrypted.

## Limits

The private library accepts up to **256 KiB** of SVG per drawing. Larger drawings can still be saved to your device. Remote resources and URL-driven document loading are disabled; embed images or import them from your device. Browser recovery is disabled. Signing out clears a drawing opened from the private library, so save or export any changes first. There is no autosave, library deletion, sharing, live collaboration, or cross-node sync.

## Install on Holm

With a Holm node running and configured as the `local` peer, install the prebuilt package:

```sh
holm @local app install \
  github.com/merinm488/holm-packaged-apps/svgedit@svgedit/v7.5.0-holm.2 \
  --host svgedit.holm.localhost
```

No local build is needed. To install the catalog version instead of pinning this release, omit `@svgedit/v7.5.0-holm.2`. For a different node, replace `@local` and the hostname with your peer name and an available hostname. You can also [try the live editor](https://mer-svgedit.fazt.sh/).

## Build and test

Build and verify from the repository root as described in [the packaging guide](../../docs/packaging.md). Built redistribution notices are under `dist/svgedit/web/notices/`, including the bundled dependencies and SVG-Edit's license and authors. To regenerate the listing screenshot, leave the disposable browser test node up with `--stay` and run `node apps/svgedit/shots.mjs`.
