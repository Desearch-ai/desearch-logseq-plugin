import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir("dist", { recursive: true });
const result = await build({
  entryPoints: ["plugin/index.js"],
  bundle: true,
  outfile: "dist/index.js",
  format: "iife",
  platform: "browser",
  target: "chrome130",
  minify: false,
  legalComments: "eof",
  metafile: true,
});
await writeFile(
  "dist/metafile.json",
  JSON.stringify(result.metafile, null, 2) + "\n",
);
console.log("Built Logseq plugin for Logseq Desktop 2.0.2 macOS ARM64.");
