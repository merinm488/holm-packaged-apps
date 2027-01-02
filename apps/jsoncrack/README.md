# JSON Crack on Holm

[JSON Crack](https://github.com/AykutSarac/jsoncrack.com/tree/v5.0.0) turns JSON, YAML, CSV, and XML into interactive graphs and trees. This package uses the upstream Apache-2.0 web app and adds a small Holm document library. It is not affiliated with JSON Crack or ToDiagram.

## Use the editor

Open **Editor** (or `/editor`). Paste or import a local file to visualize, edit, convert, query, or export it without signing in. The core editor and its Monaco files are served by your Holm node. Analytics and remote documentation previews are disabled; the package's browser policy blocks external URL imports and remote schema requests. Download external data yourself and import the local file instead. The upstream graph node limit and browser performance constraints still apply.

## Save and reopen documents

1. Use the top-right account avatar to sign in. After signing in, choose **File → Save to Holm**, name the draft, and save it. When signed out, **File** shows only **Import** and **Export**. If you already have a local draft, the same **Sign in** action gives you the option to name and save it on return. Uncheck **Save this draft to Holm after signing in** to keep it local. Finish sign-in in the same tab to keep the draft.
2. To reopen a document, choose **Saved documents** from the avatar menu and pick it from the dropdown. Your library is available when you sign in to the same Holm account on another browser or device. It contains only the documents you saved to Holm; importing or exporting a local file does not add it.
3. Edits to an open saved document autosave. Hover over the status icon by the avatar to check for **Saved to Holm** before closing the tab. If another session saves first, autosave pauses instead of overwriting it: reload the saved version or choose **Save as new** to keep your edits.

Signing in by itself does not upload a draft. While a saved document is open, **File → New** returns to browser-only editing without changing that saved document. Saved documents are stored on your Holm node and are accessible only to the account that saved them. Each member can save up to 100 documents of up to 256 KiB each. There is no live collaboration or connection to ToDiagram.

## Build, verify, or install locally

From the `holm-packaged-apps` root, with Node 22 or newer, Git, Chrome/Chromium, and the Holm CLI:

```sh
node scripts/check.mjs jsoncrack
node scripts/build.mjs jsoncrack
holm app validate dist/jsoncrack --spec-v1
```

The recipe uses Node 24 and pnpm 10 for the upstream build. It runs the build in a separate staging directory with webpack aliases for the editor and toolbar integration; it does not modify upstream source. Monaco uses the upstream lockfile version, with its license and third-party notices included under `dist/jsoncrack/notices/`.

After reviewing `holm license show`, run the browser tests on a disposable node:

```sh
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs jsoncrack
```

To deploy the tested build to your own node, replace the peer and hostname:

```sh
holm @my-node app deploy dist/jsoncrack --spec-v1 --host jsoncrack.example.com
```

The listing uses the [Material Design Icons graph outline](https://pictogrammers.com/library/mdi/icon/graph-outline/) (Apache-2.0).
