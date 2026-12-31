# Package an app for Holm

This independent repository follows the [official `holmhq/packaged-apps` guide](https://github.com/holmhq/packaged-apps/blob/main/docs/packaging.md).

## 1. Start an app branch

- Use Node 22 or newer, Git, and the Holm CLI.
- Pick a permissively licensed app. Use a numbered upstream release when one is available. If upstream has none, omit `upstream.tag` and pin a full commit SHA from the original repository. Do not use a branch name in place of a commit.
- Develop each app on a `package/<name>` branch from the latest `main`. Replace the placeholders before running the commands:

```sh
git switch main
git pull --ff-only origin main
git switch -c "package/<name>"
node scripts/new.mjs "<name>" "<owner>/<repo>"
```

`new.mjs` scaffolds tagged releases. For a commit-only pin, create the recipe manually and use a package version in the same `1.2.3-holm.1` format. The checker verifies the commit is fetchable from the declared upstream; the build does not follow a branch.

## 2. Build without editing upstream

- Keep all app-specific files under `apps/<name>/`:
  - `recipe.json` — pinned upstream commit (and release tag when available), build steps, and files to copy.
  - `build/` — build-time tools, aliases, and integration code, if needed.
  - `overlay/` — Holm configuration and any runtime code or assets.
  - `test/` — browser checks for the app's main workflows.
  - `listing/` — description, store icon, and screenshots with sample data.
  - `README.md` — what works, what differs, who can see stored data, any sign-in or size limits, and install/build/test instructions.
- Use `--fetch` to inspect upstream in `work/<name>/`. Use build settings, aliases, wrappers, or changes to the build output instead of editing upstream source.
- Deploy the result in `dist/<name>/`.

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

## 4. Publish a prebuilt release

After review and verification, run this from your package branch with the verified build still in `dist/<name>/`:

```sh
node scripts/release.mjs "<name>"
```

This creates a local `<name>/v<version>` tag containing the built app and updates `index.json` with its version and checksum. It does not push anything. Keep fetched source and built files off source branches. Commit the catalog update, add no-build install instructions to the app README, and link the package from the main README table. After approval, publish the tag and merge the source and catalog changes into `main`. Do not move a published version tag; make a new package revision instead.

Test installation from the published tag on a disposable node. Check that its version and checksum match `index.json` and that the README matches the released behavior. Once the catalog entry is on `main`, verify installation without an explicit tag as well:

```sh
holm @my-node app install "github.com/merinm488/holm-packaged-apps/<name>" --host app.example.com
```

Replace the peer, app name, and hostname for your node.

## Repository shape

```text
README.md       # App table with package folders and live previews
apps/<name>/    # Recipe, Holm adapter, tests, and listing assets
docs/           # Packaging instructions
scripts/        # Shared build and test tooling
work/<name>/     # Fetched upstream source; ignored by Git
dist/<name>/     # Built Holm app; ignored by Git
```

The [main README](../README.md) links to each package folder. Check out `main` to build an app listed there.
