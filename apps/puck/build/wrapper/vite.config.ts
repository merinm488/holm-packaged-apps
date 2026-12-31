import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const wordmarks = ["Acme", "Bluepeak", "Oakline", "Brightfield", "Novara"];
const allowed = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "0BSD"]);
const marker = "/node_modules/";

function dependencyNotices(ids: string[]): string {
  const dirs = new Set<string>();
  for (const id of ids) {
    const path = id.replace(/^\0/, "").split("?")[0].replaceAll("\\", "/");
    const at = path.lastIndexOf(marker);
    if (at === -1) continue;
    const parts = path.slice(at + marker.length).split("/");
    const name = parts.slice(0, parts[0].startsWith("@") ? 2 : 1).join("/");
    dirs.add(path.slice(0, at + marker.length) + name);
  }
  if (!dirs.size) throw new Error("No Puck dependency modules found for notices");
  return [...dirs].sort().map(dir => {
    const { name, version, license } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    if (!allowed.has(license)) throw new Error(`Review license for ${name}@${version}: ${license}`);
    const notices = readdirSync(dir, { withFileTypes: true })
      .filter(file => file.isFile() && /^(licen[cs]e|notice|copying|thirdpartynotices)(?:[.-]|$)/i.test(file.name))
      .map(file => file.name).sort();
    if (!notices.length) throw new Error(`No license notice file for ${name}@${version}`);
    return [`${name}@${version} (${license})`, ...notices.map(file => `--- ${file} ---\n${readFileSync(join(dir, file), "utf8").trim()}`)].join("\n");
  }).join("\n\n") + "\n";
}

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
    generateBundle(_options, bundle) {
      const ids = Object.values(bundle).flatMap(output => output.type === "chunk" ? Object.keys(output.modules) : []);
      this.emitFile({ type: "asset", fileName: "assets/third-party-notices.txt", source: dependencyNotices(ids) });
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
