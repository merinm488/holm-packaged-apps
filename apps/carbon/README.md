# Carbon for Holm

[Try the live demo](https://mer-carbon.fazt.sh/).

Turn source code into styled PNG and SVG images. This independent package builds the browser editor from [Carbon 4.9.10](https://github.com/carbon-app/carbon/tree/4.9.10) (MIT) without editing upstream source. The prebuilt release includes upstream’s `LICENSE` and notices for bundled browser dependencies and fonts; the deployed app serves notices at `/licenses.txt`.

## What works

- Guests can edit or drop a source file, choose a language and theme, adjust the background and window, and download PNG or SVG images. No upload is needed to render an image.
- The avatar menu offers Holm sign-in, **Snippets**, **Account**, and **Sign out**. For external identity-provider photos, it uses initials instead of fetching an image.
- Sign in, name a snippet, and press **Save**. Reopen it from **Snippets** in another browser signed in as the same member. To delete a saved snippet, open the dropdown next to **Save** and choose **Delete**. A copied private link still requires the same account.

## Who can see saved data

The editor is public to anyone with the address. Saved code and settings live in Holm's member-scoped document store; signed-out visitors and other members cannot read them through the app. There is no public publish route or autosave. Node operators are responsible for node access and backups. Browser-local settings, presets, and custom theme definitions are separate from your snippet library. A custom preset's thumbnail can show the code visible when you create it, so use a private browser profile on a shared device. There is a 512 KiB save limit, including inline images and fonts, and a 100,000-character code limit.

## Differences from hosted Carbon

- No Firebase or hosted Carbon APIs, billing, Gist imports, public snippets, embeds, URL-encoded editor state, social upload buttons, or server-side image previews. Existing links to snippets on Carbon's hosted service are not migrated. Share exported files instead.
- Use device files for backgrounds. Remote image URLs, Unsplash, and the original image-cropping UI are not available.
- CodeMirror assets, Hack, and the Latin subset of Fira Code are bundled locally. Other fonts in Carbon's selector use a matching installed font if present or fall back to monospace. Custom themes and presets are device-local.
- App requests stay on the app's origin. Clicking a link to upstream source or explicitly using the node's sign-in flow is separate from the editor's requests. Configure your Holm node's sign-in provider to enable account features.

## Install on Holm (no build required)

With your target Holm node configured as the `local` peer:

```sh
holm @local app install github.com/merinm488/holm-packaged-apps/carbon \
  --host carbon.holm.localhost
```

This installs the version listed in the catalog on `main`. To pin **4.9.10-holm.1**, use `github.com/merinm488/holm-packaged-apps/carbon@carbon/v4.9.10-holm.1` instead. Replace the peer and hostname for your own node, then open the URL Holm reports.

## Build and try from source

With Node 22, Git, the Holm CLI, and Chrome or Chromium:

```sh
node scripts/check.mjs carbon
node scripts/build.mjs carbon
holm app validate dist/carbon --spec-v1
holm license show
# After reviewing the license:
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs carbon
```

Add `--stay` to keep the disposable node up at `http://carbon.holm.localhost:8493/`. Run `node apps/carbon/shots.mjs` on that node to refresh the listing screenshot with fictional sample code. Run `bash scripts/node.sh down` when finished.
