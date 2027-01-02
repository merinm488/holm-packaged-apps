# JSON Crack on Holm

[Try the live editor](https://mer-jsoncrack.fazt.sh/editor).

[JSON Crack](https://github.com/AykutSarac/jsoncrack.com/tree/v5.0.0) turns JSON, YAML, CSV, and XML into interactive graphs and trees. This package uses the upstream Apache-2.0 web app and adds a small Holm document library. It is not affiliated with JSON Crack or ToDiagram.

## Save and reopen documents

1. Use the top-right account avatar to sign in. After signing in, choose **File → Save to Holm**, name the draft, and save it. If you already have a local draft, the same **Sign in** action gives you the option to name and save it on return.
2. To reopen a document, choose **Saved documents** from the avatar menu and pick it from the dropdown. Your library is available when you sign in to the same Holm account on another browser or device. It contains only the documents you saved to Holm; importing or exporting a local file does not add it.
3. Edits to an open saved document autosave. Hover over the status icon by the avatar to check for **Saved to Holm** before closing the tab. If another session saves first, autosave pauses instead of overwriting it: reload the saved version or choose **Save as new** to keep your edits.

Signing in by itself does not upload a draft. While a saved document is open, **File → New** returns to browser-only editing without changing that saved document. Saved documents are stored on your Holm node and are accessible only to the account that saved them. Each member can save up to 100 documents of up to 256 KiB each. There is no live collaboration or connection to ToDiagram.

The editor and graph run in your browser, and Holm serves the editor assets locally. External URL imports and remote schema requests are disabled; download the data yourself and import a local file instead. Browser graph limits still apply.

## Install on Holm (no build required)

Install the prebuilt **5.0.0-holm.1** release directly on your Holm node:

```sh
holm @my-node app install github.com/merinm488/holm-packaged-apps/jsoncrack@jsoncrack/v5.0.0-holm.1 \
  --host jsoncrack.example.com
```

Replace `@my-node` with your Holm peer and `jsoncrack.example.com` with a hostname available on that node. Open the URL that Holm reports. No source checkout, Node.js, or build step is required for this install.

## Build and verify from source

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
