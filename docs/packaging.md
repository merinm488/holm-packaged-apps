# Package an app for Holm

This independent repository follows the [official `holmhq/packaged-apps` guide](https://github.com/holmhq/packaged-apps/blob/main/docs/packaging.md). Use the official guide to check whether an app is a good fit, which licenses are supported, and how to design the integration.

## 1. Start an app branch

- Use Node 22 or newer, Git, and the Holm CLI.
- Pick a permissively licensed app with a numbered upstream release.
- Start one branch per app from the latest `main`. Replace the placeholders before running the commands:

```sh
git switch main
git pull --ff-only origin main
git switch -c "package/<name>"
node scripts/new.mjs "<name>" "<owner>/<repo>"
```

## 2. Build without editing upstream

- Keep all app-specific files under `apps/<name>/`:
  - `recipe.json` — pinned upstream tag and commit, build steps, and files to copy.
  - `build/` — build-time tools, aliases, and integration code, if needed.
  - `overlay/` — Holm configuration and any runtime code or assets.
  - `test/` — browser checks for the app's main workflows.
  - `listing/` — description, store icon, and screenshots with sample data.
  - `README.md` — what works, what differs, and who can see stored data.
- Use `--fetch` to inspect upstream in `work/<name>/`. Use build settings, aliases, wrappers, or changes to the build output instead of editing upstream source.
- Deploy the result in `dist/<name>/`, not the recipe folder. Don't commit `work/` or `dist/` to a source branch.

```sh
node scripts/build.mjs "<name>" --fetch
node scripts/check.mjs "<name>"
node scripts/build.mjs "<name>"
holm app validate "dist/<name>" --spec-v1
```

## 3. Verify in a browser

- Use Chrome or Chromium. If needed, run `npm ci` and `npx playwright-core install chromium`.
- Review Holm's usage license before opting in to start a disposable node.
- Test the app's main workflows and relevant permissions. Tests should fail on page errors or automatic requests to another server.
- Add `--stay` for manual review. Run `bash scripts/node.sh down` when finished.

```sh
holm license show
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs "<name>"
```

## 4. Share an app branch

- After the checks pass, push `package/<name>` to this repository. Keep the app's files on that branch; don't merge them into `main`.
- Add a row to the [app table on `main`](../README.md) with a link to the branch's app folder, a note about what the Holm adapter adds, and a live demo link if available.
- To try an app, open its live demo or check out its branch and follow the build steps above. The branch contains the recipe and adapter, not a ready-to-install build. No release tag or catalog update is required.

From a clone of this repository, replace `<name>` with the app's name:

```sh
git fetch origin
git switch --track "origin/package/<name>"
```

If you already have the local branch, use `git switch "package/<name>"` instead.
