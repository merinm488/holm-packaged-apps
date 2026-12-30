# GraphiQL for Holm

[Live demo](https://mer-graphiql.fazt.sh/) · Package `6.1.2-holm.1`

[GraphiQL](https://github.com/graphql/graphiql) is a browser editor for GraphQL. This independent package wraps the published MIT-licensed GraphiQL 6.1.2 npm release and its Collections plugin, without changing upstream source. The editor, schema explorer, query builder, history, and Collections import/export are GraphiQL's own UI. The Holm avatar beside the operation picker opens the sign-in, account, sign-out, and sync controls.

## What works

- **No endpoint required.** The fictional reading-room demo runs queries and schema introspection entirely in the browser. The package has no default external endpoint, analytics, CDN assets, or remote fonts. It bundles the editor and its workers.
- **Guest:** anyone with the app address can use the demo and save Collections in their browser. Guest data does not move to a Holm account on sign-in. If you want to move it, export JSON as a guest, remove any sensitive data and request headers, and import after signing in.
- **Signed in:** saved Collections and their operation text and variables sync to private, per-member storage on this Holm node. Other app members cannot read them; this does not protect the data from the node operator. If another session saved first, the stale write is rejected. Copy any unsaved work and reload before retrying; check the avatar menu for sync status.

Only Collections sync. Drafts, settings, history, and results do not sync; local browser data may be accessible to anyone who can use that browser profile. Signed-in storage rejects non-empty request headers, and tab header persistence is disabled. Don't put secrets in query text or variables. Review clipboard copies and exported JSON before sending them: GraphiQL exports its in-memory view, which can include variables, guest headers, and changes that did not sync. Sync is limited to 256 KiB per save. Previously created hosted share links no longer open shared operations. There is no automatic migration from other installs.

## Install on Holm

With a Holm node running and configured as the `local` peer, install the prebuilt package:

```sh
holm @local app install \
  github.com/merinm488/holm-packaged-apps/graphiql@graphiql/v6.1.2-holm.1 \
  --host graphiql.holm.localhost
```

No local build is needed. Open the URL Holm reports. Replace the peer and hostname for a different node, or omit `@graphiql/v6.1.2-holm.1` to use the version in the package index. The live demo and the prebuilt package start without an external endpoint configured.

## Build from source

To build a custom copy, run these commands from the repository root with Node.js 22.12+ and the Holm CLI. Replace the peer and host with your own:

```sh
node scripts/build.mjs graphiql
holm app validate dist/graphiql --spec-v1
holm @your-peer app deploy dist/graphiql --spec-v1 --host graphiql.example.com
```

The package includes the upstream MIT license and third-party notices at `/THIRD-PARTY-NOTICES.txt`. See [the packaging guide](../../docs/packaging.md) for the disposable browser tests.

## Use a real GraphQL endpoint

To build for an endpoint you operate, set `endpoint` in [overlay/web/endpoint.json](overlay/web/endpoint.json) to an HTTPS URL or a same-origin path. For HTTPS on another host, add that endpoint's exact HTTPS URL (without query or fragment) to `connect-src` in [overlay/holm.json](overlay/holm.json). Do not put tokens or other credentials in the URL or build files. Rebuild and redeploy to your own host.

Every page load still starts in the offline demo. Open the avatar menu and choose **Connect to endpoint** to allow the browser to fetch the schema and send operations to that URL. Use **Disconnect (return to demo)** to stop the connection. The node does not proxy requests, Holm sign-in does not authenticate to the endpoint, cookies are omitted, and redirects are not followed. The endpoint must allow the app origin via CORS. Queries and mutations use GraphQL over HTTP; subscriptions are not configured.

## Updating the package

When updating, select a `graphiql@…` tag (this upstream monorepo also tags unrelated packages), and update the matching npm pins and lockfile in `build/` along with the recipe.
