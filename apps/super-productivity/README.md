# Super Productivity for Holm

This independent package builds the MIT-licensed [Super Productivity v21.0.0](https://github.com/super-productivity/super-productivity/releases/tag/v21.0.0) web app without patching its source. Use it for local tasks, planning, and time tracking. No Holm account is needed to use the planner.

## What Holm adds

Open **Holm sign-in** in the app header. After sign-in, the avatar opens your Holm account menu and a **private backup** panel. Export a JSON file from **Settings → Sync & Backup → Import/Export**, then upload it in the Holm panel. The panel keeps one copy (up to 900 KiB) per member. Export and upload again to replace it. To restore, download the backup and import it using the same settings page. **Import replaces your current workspace and settings.** Export your current workspace first.

Tasks, settings, and time tracking stay in your browser unless you enable sync or explicitly export and upload a backup. The same browser profile on the same app hostname sees the same local workspace even when you switch accounts or sign out. Use separate browser profiles for separate local workspaces. Clearing browser data can remove local work. Other visitors and members cannot retrieve the Holm copy; the node operator and infrastructure backups may have access. The file is not end-to-end encrypted. Deleting the Holm copy does not delete files you downloaded, local tasks, or copies in node backups.

## Experimental Holm sync (browser only)

The `21.0.0-holm.2` source candidate adds **Holm** in **Configure Sync**. Open the sync button, choose **Use WebDAV, Dropbox or a folder**, then select **Holm** in the provider dropdown. If you sign in from there, the app reopens Configure Sync with Holm selected. It does not enable sync until you save. Enter the same encryption password on each browser; Holm does not receive it. This uses the app's existing file-sync engine, with same-origin, member-private storage and revision checks for concurrent writes. Browser sync is opt-in and separate from manual backup.

Start with one populated browser and a fresh profile on the other. If two devices already have independent data, first sync stops instead of offering to replace either side. Choose **Download this device's backup**, cancel, and export the other device separately. Treat those downloads as private: they are plaintext. The [read-only triage tool](first-sync-migration.md) can compare the exports but cannot merge them. Do not import one over the other to combine tasks.

The configured browser workspace stays bound to the Holm member who enabled sync. A different session cannot access it through sync. Signing out does not erase browser-local work; keep different Holm accounts in separate browser profiles. There is no account-rebind workflow. Holm sync uses the single-file (v2) protocol; Surgical/split-file sync, force overwrite, native clients, and external network integrations are unavailable. Each sync write is limited to 768 KiB of request JSON, or less if the node applies a tighter limit. Recovery, password rotation, and large real workspaces have not been fully verified; use the candidate with sample data first. The classic empty Today illustration, hint, and **Add more** button are also restored.

## Other limitations

Desktop- and mobile-native features and optional bundled plugins are not part of this web package. Upstream settings for unavailable integrations may still be visible. Chromium can log a View Transition error when you use Back from the node login page; the app still loads.

## Install on Holm

For a running local Holm node that uses `holm.localhost`, run this from the machine hosting the node:

```sh
holm @local app install github.com/merinm488/holm-packaged-apps/super-productivity \
  --host super-productivity.holm.localhost
```

Use an available hostname if that one is already in use. If your local node is configured as a CLI peer, use `holm @local app install` instead. For a remote node, use `holm @my-node app install` and a hostname allowed on that node.

Holm downloads the prebuilt release listed in the catalog on `main`. That release is **21.0.0-holm.1**, with manual backup only. To pin it explicitly, use `github.com/merinm488/holm-packaged-apps/super-productivity@super-productivity/v21.0.0-holm.1`. You do not need Node or the upstream source. The live demo runs the **21.0.0-holm.2** sync candidate, which is not yet available as a prebuilt release.

## Build and check

From the repository root, with Node 22 or later and the Holm CLI:

```sh
node --test apps/super-productivity/test/unit/*.test.mjs
node scripts/check.mjs super-productivity
node scripts/build.mjs super-productivity
holm app validate dist/super-productivity --spec-v1
# Review holm license show before opting in:
HOLM_ACCEPT_TEST_LICENSE=1 node scripts/try.mjs super-productivity
```

The recipe selects package-owned Angular replacement modules, templates, and the Holm transport. It does not modify checked-in upstream files. The replacements keep the upstream MIT license; the classic Today art is from Super Productivity `v20.3.2` (MIT). Review replacement modules against upstream whenever the recipe's pin changes.
