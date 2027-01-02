# Holm Packaged Apps

This repository follows the [official `holmhq/packaged-apps` guide](https://github.com/holmhq/packaged-apps/blob/main/docs/packaging.md). It is not an official Holm catalog or affiliated with the upstream apps.

| App | Notes | Preview |
| --- | --- | --- |
| [TakeNote](apps/takenote/) | Holm sign-in, private per-account autosave, and [MCP tools for notes and categories](apps/takenote/#connect-an-ai-assistant) on the live demo. | [Live demo](https://mer-takenote.fazt.sh) |
| [JS Paint](apps/jspaint/) | Optional Holm sign-in with a private drawing library. Signed-out users can still open and save device files. | [Live demo](https://mer-jspaint.fazt.sh) |
| [Puck](apps/puck/) | Holm sign-in, drafts shared among app admins, and explicit publishing to public pages. | [Live demo](https://mer-puck.fazt.sh/) |
| [Wireflow](apps/wireflow/) | Browser-based flow editing with optional Holm sign-in and private diagram copies. | [Live demo](https://mer-wireflow.fazt.sh/) |
| [SVG-Edit](apps/svgedit/) | Browser-based SVG editing with device-file actions and an optional private drawing library on Holm. | [Live demo](https://mer-svgedit.fazt.sh/) |
| [GraphiQL](apps/graphiql/) | GraphQL editor with a browser-local demo and optional private Collections on Holm. | [Live demo](https://mer-graphiql.fazt.sh/) |
| [JSON Crack](apps/jsoncrack/) | Browser-based JSON graphs with optional Holm sign-in, private saved documents, and autosave. | [Live demo](https://mer-jsoncrack.fazt.sh/editor) |
| [OmniTools](apps/omni-tools/) | Browser-based utilities with optional Holm sign-in and private favorites sync. | [Live demo](https://mer-omni-tools.fazt.sh/) |
| [Carbon](apps/carbon/) | Code-to-image editor with local PNG/SVG export, optional Holm sign-in, and private snippets. | [Live demo](https://mer-carbon.fazt.sh/) |
| [Super Productivity](apps/super-productivity/) | Browser-local tasks, planning, and time tracking, with opt-in encrypted Holm sync and private manual backups. | [Live demo](https://mer-super-productivity.fazt.sh/) |

## Install without building

With your Holm node running and configured as the `local` peer, use the package folder name from the table:

```sh
holm @local app install github.com/merinm488/holm-packaged-apps/super-productivity \
  --host super-productivity.holm.localhost
```

Replace the app name and hostname for another package. For a different node, replace `@local` and use a hostname available on that node. Holm installs the prebuilt version in [the catalog](index.json) on the default branch. For an app not yet in that catalog, use the pinned install command in its README. The app READMEs also explain what sign-in and storage do.

## Build from source

Each package builds from a pinned upstream release or commit without editing its source. `apps/<name>/` contains the recipe, Holm integration, browser tests, and listing assets. The fetched source in `work/` and built packages in `dist/` are not committed to the source branches.

Start with [the packaging guide](docs/packaging.md). Shared tooling and upstream attribution are documented in [NOTICE.md](NOTICE.md). Open a package folder for its build and test instructions, or use the table to try its live preview.
