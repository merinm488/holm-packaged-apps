# Puck

[Puck](https://github.com/puckeditor/puck) by the Puck Contributors, MIT licensed. This package is not made or endorsed by the Puck project.

**Works on Holm:** visual drag-and-drop editing, example pages, heading checks, Holm sign-in, saving drafts, and publishing pages.

**Good to know**

- Anyone with the address can view published pages and try the editor. Open `/edit` for the home page or add `/edit` to a page's path, then use the bottom-left avatar to sign in.
- Only Holm app admins can save drafts or publish. Drafts are shared among admins and aren't visible to other visitors. Choose **Save draft** in the avatar menu to keep a change private, or **Publish** to make it public.
- If another admin saves first, reload before trying again. The app doesn't merge edits or keep publishing history. Saving needs a sign-in provider configured on the node.
- Example images and fonts are served locally. Image fields only load files from the same site. Media uploads, Puck AI, Puck Cloud integration, and server-side rendering are left out.

**How it's done:** `build/wrapper/` reuses the [standalone Holm adapter](https://github.com/merinm488/puck/tree/aaea95077f153c9284b1361bab503c5509dbe9c8/holm) around the original Puck `v0.24.2` editor and demo. The build fetches that release without changing its source. `overlay/api/main.js` checks Holm sign-in and stores drafts and published pages on the node.
