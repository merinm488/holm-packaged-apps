# Package an app for Holm

This independent repository follows the [official `holmhq/packaged-apps` guide](https://github.com/holmhq/packaged-apps/blob/main/docs/packaging.md). Use the official guide to check whether an app is a good fit, which licenses are supported, and how to design the integration.

## 1. Start an app branch

- Use Node 22 or newer, Git, and the Holm CLI.
- Pick a permissively licensed app with a numbered upstream release.
- Start one branch per app from the latest `main`. Replace the placeholders before running the commands:

```sh
NAME='<name>'
UPSTREAM='<owner>/<repo>'
git switch main
git pull --ff-only origin main
git switch -c "package/$NAME"
node scripts/new.mjs "$NAME" "$UPSTREAM"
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
node scripts/build.mjs "$NAME" --fetch
node scripts/check.mjs "$NAME"
node scripts/build.mjs "$NAME"
holm app validate "dist/$NAME" --spec-v1
```

## 3. Verify in a browser

- Use Chrome or Chromium. If needed, run `npm ci` and `npx playwright-core install chromium`.
- Review Holm's usage license before opting in to start a disposable node.
- Test the app's main workflows and relevant permissions. Tests should fail on page errors or automatic requests to another server.
- Add `--stay` for manual review. Run `bash scripts/node.sh down` when finished.

```sh
holm license show
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs "$NAME"
```

## 4. Publish after review

1. Review the app branch, merge it into this repo's `main`, and build and test that exact revision.
2. Run `node scripts/release.mjs "$NAME"`. It prepares a local `<name>/v<upstream-version>-holm.<revision>` tag and updates `index.json`. Nothing is pushed.
3. Inspect the built files and metadata, publish the tag, and test an install from that exact tag on a disposable node.
4. After installation succeeds, commit and push the updated `index.json`. It lists verified, published tags and checksums—not in-progress recipes.
5. Never move a published tag. Raise the `-holm.N` suffix when changing a package without a new upstream release.

Release tags contain the finished app: Holm does not build it during installation or fetch the upstream source at runtime.
