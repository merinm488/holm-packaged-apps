# Super Productivity for Holm

This independent package builds the MIT-licensed [Super Productivity v21.0.0](https://github.com/super-productivity/super-productivity/releases/tag/v21.0.0) web app without patching its source. Use it for local tasks, planning, and time tracking. No Holm account is needed to use the planner.

## What Holm adds

Open **Holm sign-in** in the app header. After sign-in, the avatar opens your Holm account menu and a **private backup** panel. Export a JSON file from **Settings → Sync & Backup → Import/Export**, then upload it in the Holm panel. The panel keeps one copy (up to 900 KiB) per member. Export and upload again to replace it. To restore, download the backup and import it using the same settings page. **Import replaces your current workspace and settings.** Export your current workspace first.

Tasks, settings, and time tracking stay in your browser unless you explicitly export and upload a backup. The same browser profile on the same app hostname sees the same local workspace even when you switch accounts or sign out. Use separate browser profiles for separate local workspaces. Clearing browser data can remove local work. Other visitors and members cannot retrieve the Holm copy; the node operator and infrastructure backups may have access. The file is not end-to-end encrypted. Deleting the Holm copy does not delete files you downloaded, local tasks, or copies in node backups.

## What does not work

There is no automatic backup, cross-device sync, merge, or shared workspace. The same-origin policy blocks external sync, network integrations, and remotely hosted assets. Upstream settings for these features may still be visible. This build does not ship the optional bundled plugins or desktop- and mobile-native features. Chromium can log a View Transition error when you use Back from the node login page; the app still loads.

## Install on Holm

For a running local Holm node that uses `holm.localhost`, run this from the machine hosting the node:

```sh
holm @local app install github.com/merinm488/holm-packaged-apps/super-productivity \
  --host super-productivity.holm.localhost
```

Use an available hostname if that one is already in use. If your local node is configured as a CLI peer, use `holm @local app install` instead. For a remote node, use `holm @my-node app install` and a hostname allowed on that node.

Holm downloads the prebuilt release listed in the catalog on `main`. To pin **21.0.0-holm.1**, use `github.com/merinm488/holm-packaged-apps/super-productivity@super-productivity/v21.0.0-holm.1` instead. You do not need Node or the upstream source.

## Build and check

From the repository root, with Node 22 or later and the Holm CLI:

```sh
node scripts/check.mjs super-productivity
node scripts/build.mjs super-productivity
holm app validate dist/super-productivity --spec-v1
# Review holm license show before opting in:
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs super-productivity
```
