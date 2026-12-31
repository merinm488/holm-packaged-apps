# Holm Packaged Apps

This repository follows the [official `holmhq/packaged-apps` guide](https://github.com/holmhq/packaged-apps/blob/main/docs/packaging.md). It is not an official Holm catalog or affiliated with the upstream apps.

| App | Notes | Preview |
| --- | --- | --- |
| [TakeNote](apps/takenote/) | Holm sign-in and private, per-account autosave for notes and categories, replacing GitHub repository sync. | [Live demo](https://mer-takenote.fazt.sh) |
| [JS Paint](apps/jspaint/) | Optional Holm sign-in with a private drawing library. Signed-out users can still open and save device files. | [Live demo](https://mer-jspaint.fazt.sh) |
| [Puck](apps/puck/) | Holm sign-in, private drafts for app admins, and explicit publishing to public pages. | [Live demo](https://mer-puck.fazt.sh/) |
| [Wireflow](apps/wireflow/) | Browser-based flow editing with optional Holm sign-in and private diagram copies. | [Live demo](https://mer-wireflow.fazt.sh/) |
| [SVG-Edit](apps/svgedit/) | Browser-based SVG editing with device-file actions and an optional private drawing library on Holm. | [Live demo](https://mer-svgedit.fazt.sh/) |
| [GraphiQL](apps/graphiql/) | GraphQL editor with a browser-local demo and optional private Collections on Holm. | [Live demo](https://mer-graphiql.fazt.sh/) |
| [OmniTools](apps/omni-tools/) | Browser-based utilities with optional Holm sign-in and private favorites sync. | — |

Each package builds from a pinned upstream release or commit without editing its source. `apps/<name>/` contains the recipe, Holm integration, browser tests, and listing assets. The fetched source in `work/` and built packages in `dist/` are not committed to the source branches.

Start with [the packaging guide](docs/packaging.md). Shared tooling and upstream attribution are documented in [NOTICE.md](NOTICE.md). Use the table above to open each package's folder for local build instructions, or try a live preview where available. Verified builds for [TakeNote](apps/takenote/#install-on-holm), [JS Paint](apps/jspaint/#install-on-holm), [Puck](apps/puck/#install-on-holm), [Wireflow](apps/wireflow/#install-on-holm), [SVG-Edit](apps/svgedit/#install-on-holm), and [GraphiQL](apps/graphiql/#install-on-holm) can be installed on your own Holm node.
