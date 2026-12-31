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

## Connect an AI assistant

The TakeNote source build (`0.7.2-holm.2`) adds MCP. Try it on the [live demo](https://mer-takenote.fazt.sh/) at `https://mer-takenote.fazt.sh/_holm/mcp`. The `0.7.2-holm.1` catalog release above does not include MCP.

To host it yourself, build it from source and deploy it to a Holm node that supports app MCP (tested on 0.336.0):

```sh
node scripts/build.mjs takenote
holm @your-peer app deploy dist/takenote --spec-v1 --host notes.example.com
```

Add `https://mer-takenote.fazt.sh/_holm/mcp` as a **remote MCP server** using **Streamable HTTP** and **OAuth**. For your own deployment, substitute your app’s hostname. If your client uses an `mcpServers` JSON configuration, a typical entry looks like this:

```json
{
  "mcpServers": {
    "takenote-live": {
      "url": "https://mer-takenote.fazt.sh/_holm/mcp"
    }
  }
}
```

Configuration formats vary by client. If yours asks for a transport, select **HTTP (Streamable HTTP)**, not SSE or stdio. Then use the client’s sign-in flow to authenticate with Holm and approve the access you want. No API key is needed. You can manage or revoke access in [TakeNote’s AI connections](https://mer-takenote.fazt.sh/_holm/connect/connections).

**CLI examples**

For Claude Code, add the server, then run `/mcp` in a session to sign in:

```sh
claude mcp add --transport http takenote-live https://mer-takenote.fazt.sh/_holm/mcp
```

For Pi:

```sh
pi mcp add takenote-live \
  --url https://mer-takenote.fazt.sh/_holm/mcp \
  --oauth-client-registration dcr
pi mcp login takenote-live
```

If Pi is already open, run `/reload`, then use `/mcp` to check the connection.

| Access | Tools |
| --- | --- |
| **See your data** | `notes_list` (search, filter, and paginate), `notes_get` (full Markdown or text), `scratchpad_get`, `categories_list` |
| **Make changes** | `notes_create`, `notes_update` (replace or append text, categorize/uncategorize, set favorites, edit the scratchpad), `notes_trash`, `notes_restore`, `categories_create`, `categories_rename` |
| **Risky actions** | `notes_delete` (only from Trash), `trash_empty`, `categories_delete` (keeps the notes, uncategorized) |

Try: *“Create a packing checklist in TakeNote and mark it as a favorite.”* The connector receives the data it reads. Approve **Risky actions** only if you want it to remove categories or permanently delete notes; TakeNote does not prompt again on each tool call.

Every write needs the latest `expectedRevision` returned by a tool and a fresh `idempotency_key` (reuse it only to retry the same call). If TakeNote returns `REVISION_CONFLICT`, read the current workspace before trying again. Agent writes use the same revision as browser autosave: reload an older editor tab before continuing, and export any unsaved work first. MCP does not change browser preferences or add sharing.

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
