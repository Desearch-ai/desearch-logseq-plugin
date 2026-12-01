// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { approvedQaNativeHost } from "./qa-host.js";

export function adaptCaller(original) {
  const before = 'import { approvedNativeHost } from "./native-host.js";';
  const after =
    'import { approvedQaNativeHost as approvedNativeHost } from "../../ci/retained-qa/qa-host.js";';
  assert.equal(original.split(before).length, 2);
  return original.replace(before, after);
}

const sha = (data) => createHash("sha256").update(data).digest("hex");
const gitHead = (directory) =>
  execFileSync("git", ["-C", directory, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();

export async function run() {
  const wrapper = fileURLToPath(new URL("../../", import.meta.url));
  const product = path.join(wrapper, "product");
  assert.equal(process.cwd(), product);
  const commit = gitHead(product);
  const workflowCommit = gitHead(wrapper);
  const sw = (flag) =>
    process.platform === "darwin"
      ? execFileSync("sw_vers", [flag], { encoding: "utf8" }).trim()
      : "";
  assert.ok(
    approvedQaNativeHost(
      process.env,
      process.platform,
      process.arch,
      commit,
      sw("-productVersion"),
      sw("-buildVersion"),
    ),
    "Isolated QA host and separate workflow/product bindings required",
  );
  const pins = JSON.parse(
    await readFile(new URL("candidate.json", import.meta.url)),
  );
  assert.equal(commit, pins.sourceCommit);
  const original = await readFile(
    path.join(product, "scripts/native-macos-smoke.js"),
    "utf8",
  );
  assert.equal(sha(original), pins.nativeCallerSha256);
  assert.equal(
    sha(await readFile(path.join(product, "scripts/native-host.js"))),
    pins.nativeHostSha256,
  );
  const candidate = path.join(
    product,
    "artifacts/desearch-logseq-plugin-0.1.0.zip",
  );
  assert.equal(sha(await readFile(candidate)), pins.zipSha256);
  const adapted = adaptCaller(original);
  assert.equal(sha(adapted), pins.generatedCallerSha256);
  const generated = path.join(
    product,
    "scripts/native-retained-qa.generated.js",
  );
  // One reviewed import substitution only; all native assertions stay identical.
  await writeFile(generated, adapted, { flag: "wx" });
  try {
    const child = spawnSync(process.execPath, [generated], {
      cwd: product,
      env: process.env,
      stdio: "inherit",
    });
    assert.equal(child.status, 0, "Independent native QA did not pass");
    assert.equal(sha(await readFile(candidate)), pins.zipSha256);
    const observed = JSON.parse(
      await readFile(path.join(product, "verification/tested-artifact.json")),
    );
    assert.equal(observed.sourceCommit, pins.sourceCommit);
    assert.equal(observed.zipSha256, pins.zipSha256);
    assert.deepEqual(observed.members, pins.members);
    await writeFile(
      path.join(product, "verification/qa-bindings.json"),
      JSON.stringify(
        {
          workflowCommit,
          actualGithubSha: process.env.GITHUB_SHA,
          productSource: commit,
          originalArtifactId: pins.artifactId,
          originalRunId: pins.runId,
          originalCallerSha256: pins.nativeCallerSha256,
          originalHostSha256: pins.nativeHostSha256,
          generatedCallerSha256: sha(adapted),
          zipSha256: pins.zipSha256,
          environmentPinsRewritten: false,
          nativeTestBodyChanged: false,
          guardAdaptation:
            "Separate workflow/product revision checks replace the original single-SHA relationship",
          rebuilt: false,
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    await unlink(generated);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await run();
