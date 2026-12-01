// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

await mkdir("artifacts", { recursive: true });
const pkg = JSON.parse(await readFile("package.json", "utf8"));
const commit = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const dirty = Boolean(
  execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim(),
);
const name = pkg.name + "-" + pkg.version + ".zip";
execFileSync("python3", ["scripts/archive.py", name, commit, String(dirty)]);
const data = await readFile("artifacts/" + name);
const sha256 = createHash("sha256").update(data).digest("hex");
await writeFile("artifacts/" + name + ".sha256", sha256 + "  " + name + "\n");
console.log(
  JSON.stringify({ artifact: name, sha256, sourceCommit: commit, dirty }),
);
