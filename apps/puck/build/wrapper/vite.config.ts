import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const wordmarks = ["Acme", "Bluepeak", "Oakline", "Brightfield", "Novara"];

export default defineConfig({
  plugins: [{
    name: "puck-demo-assets",
    renderChunk(code) {
      // The demo computes a template key with Node Buffer. Use browser APIs
      // in the emitted bundle without including a Node compatibility layer.
      const localized = code
        .replace(/\bBuffer\.from(?=\(\s*`)/g,
          '(value => ({ toString: () => btoa(String.fromCharCode(...new TextEncoder().encode(value))) }))')
        // These image defaults also appear in templates.
        .replace(/https:\/\/images\.unsplash\.com\/photo-[^"'\s]+/g, "/example/landscape.svg")
        .replace("Use a placehold.co wordmark for a fictional company, such as ", "Use a local wordmark, such as ")
        .replace(" Change the text (use + for spaces) and optionally the font", " Select a different bundled wordmark as needed")
        .replace(/https:\/\/placehold\.co\/200x64\/transparent\/333333\?text=(Acme|Bluepeak|Oakline|Brightfield|Novara)&font=[a-z-]+/g,
          (_, name) => "/example/" + name.toLowerCase() + ".svg");
      return localized === code ? null : { code: localized, map: null };
    },
    generateBundle() {
      for (const name of wordmarks) {
        this.emitFile({ type: "asset", fileName: "example/" + name.toLowerCase() + ".svg",
          source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 64"><text x="100" y="43" text-anchor="middle" fill="#333" font-family="sans-serif" font-size="28" font-weight="bold">${name}</text></svg>`,
        });
      }
      this.emitFile({ type: "asset", fileName: "favicon.ico", source: readFileSync(here("../apps/demo/app/favicon.ico")) });
      this.emitFile({ type: "asset", fileName: "assets/Inter-OFL.txt", source: readFileSync(here("./src/fonts/OFL.txt")) });
    },
  }],
  resolve: {
    dedupe: ["@puckeditor/core", "react", "react-dom", "lucide-react", "classnames"],
    alias: [
      { find: /^@\/core(?:\/types)?$/, replacement: "@puckeditor/core" },
      { find: "@/core/lib/generate-id", replacement: here("./src/demo-id.ts") },
      { find: "@/core/lib", replacement: here("./src/demo-core.ts") },
      { find: "next/dynamic", replacement: here("./src/demo-dynamic.ts") },
      { find: "lucide-react/dynamicIconImports", replacement: here("./src/demo-icons.ts") },
    ],
  },
  esbuild: { jsx: "automatic" },
  build: { outDir: "web" },
});
