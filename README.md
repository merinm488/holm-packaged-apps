# Holm Packaged Apps

Independent Holm integrations for open-source apps, maintained by Merin Mathew. This repository follows the [official `holmhq/packaged-apps` guide](https://github.com/holmhq/packaged-apps/blob/main/docs/packaging.md). It is not an official Holm catalog or affiliated with the upstream apps.

| App | Status | Preview |
| --- | --- | --- |
| [TakeNote](https://github.com/merinm488/holm-packaged-apps/tree/package/takenote/apps/takenote) | First package, on `package/takenote` | [Live demo](https://mer-takenote.fazt.sh) |

Each package builds a pinned upstream release without editing its source. `apps/<name>/` contains the recipe, Holm integration, browser tests, and listing assets. The fetched source in `work/` and built packages in `dist/` are not committed to the source branches.

Start with [the packaging guide](docs/packaging.md). Shared tooling and upstream attribution are documented in [NOTICE.md](NOTICE.md). The [release index](index.json) lists published packages only; the live preview is not an installable release tag.
