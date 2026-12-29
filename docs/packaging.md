# Package an app for Holm

This independent repository follows the [official `holmhq/packaged-apps` guide](https://github.com/holmhq/packaged-apps/blob/main/docs/packaging.md). Start there for app fit, compatible licenses, recipes, server design, browser tests, and listing assets. The workflow below applies that guide to this repository, using TakeNote as the example.

## 1. Start an app branch

Use one branch per app. Start from the latest `main`, not from another app's branch. TakeNote already has a recipe on its own branch; check it out to follow the examples below:

```sh
git fetch origin
git switch --track origin/package/takenote
```

To scaffold a new package, use `node scripts/new.mjs <app> <owner/repo>` on its own `package/<app>` branch. For reference, TakeNote's upstream is `taniarascia/takenote` and its release is `v0.7.2`.

## 2. Build without modifying upstream

Keep your files in `apps/<app>/`: `recipe.json` pins the upstream release and build, `build/` adds build tools or integration aliases, `overlay/` supplies Holm runtime files, `test/` holds browser tests, and `listing/` contains the store text and screenshots. The app's README should say what works, what differs, and who can see its data.

```sh
node scripts/build.mjs takenote --fetch  # inspect the pinned upstream in work/takenote/
node scripts/check.mjs takenote
node scripts/build.mjs takenote          # fetch and build from scratch into dist/takenote/
holm app validate dist/takenote --spec-v1
```

Use Node 22 or newer, Git, and the Holm CLI. The app runs from the files built into `dist/takenote/`, not from GitHub at runtime. Neither `work/` nor `dist/` belongs on a source branch.

## 3. Verify in a browser

Use Chrome or Chromium. If you don't have it, run `npm ci` and `npx playwright-core install chromium`. Review the Holm license before opting into initialization of a disposable node:

```sh
holm license show
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs takenote
```

Pass `--stay` to preview manually, then run `bash scripts/node.sh down` when finished. The test browser should exercise the reason people use the app, test permissions where relevant, and fail on page errors or automatic calls to outside servers. Run these checks locally before pushing; automated repository checks are not enabled yet.

## 4. Prepare a release only after review

App branches are for development and review; merge ready recipes into this repository's `main` before cutting public tags. Build and test the exact merged revision, then run `node scripts/release.mjs takenote`. It prepares the local `takenote/v0.7.2-holm.1` tag and updates `index.json` without pushing either. Only publish after checking the built files and release metadata. Publish the tag, test an explicit-tag install on a disposable node, then commit and publish the updated index. Never move a published version tag; raise the `-holm.N` suffix for package changes instead.

The tag contains the complete built app so install doesn't run a build. `index.json` is the catalog of verified, published tags and their checksums, not a list of in-progress recipes.
