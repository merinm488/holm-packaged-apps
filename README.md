# Holm Packaged Apps

This repository follows the [official `holmhq/packaged-apps` guide](https://github.com/holmhq/packaged-apps/blob/main/docs/packaging.md). It is not an official Holm catalog or affiliated with the upstream apps.

| App | Notes | Preview |
| --- | --- | --- |
| [TakeNote](https://github.com/merinm488/holm-packaged-apps/tree/package/takenote/apps/takenote) | Holm sign-in and private, per-account autosave for notes and categories, replacing GitHub repository sync. | [Live demo](https://mer-takenote.fazt.sh) |

Each package builds a pinned upstream release without editing its source. `apps/<name>/` contains the recipe, Holm integration, browser tests, and listing assets. The fetched source in `work/` and built packages in `dist/` are not committed to the source branches.

Start with [the packaging guide](docs/packaging.md). Shared tooling and upstream attribution are documented in [NOTICE.md](NOTICE.md). Use the table above to open an app’s branch and build it locally, or try its live preview. App code stays on its own branch; this repository does not publish installable releases.
