// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { approvedQaNativeHost, productSource } from "./qa-host.js";
import { adaptCaller } from "./run.js";

const wrapper = "a".repeat(40);
const env = {
  GITHUB_ACTIONS: "true",
  RUNNER_ENVIRONMENT: "github-hosted",
  GITHUB_REPOSITORY: "Desearch-ai/desearch-logseq-plugin",
  RUNNER_OS: "macOS",
  RUNNER_ARCH: "ARM64",
  LOGSEQ_NATIVE_CI_APPROVED: "approved",
  ImageVersion: "20261123.0558.1",
  EXPECTED_SOURCE_SHA: productSource,
  EXPECTED_WORKFLOW_SHA: wrapper,
  GITHUB_SHA: wrapper,
  GITHUB_EVENT_NAME: "workflow_dispatch",
  GITHUB_RUN_ATTEMPT: "1",
  GITHUB_REF: "refs/heads/oto/logseq-retained-qa",
};
const approved = (
  candidate = env,
  platform = "darwin",
  arch = "arm64",
  source = productSource,
  version = "15.8.2",
  build = "24H232",
  actualWrapper = wrapper,
) =>
  approvedQaNativeHost(
    candidate,
    platform,
    arch,
    source,
    version,
    build,
    actualWrapper,
  );

test("both approved images pass with truthful, distinct workflow and product pins", () => {
  const before = JSON.stringify(env);
  for (const image of ["20261123.0558.1", "20261130.0572.1"])
    assert.equal(approved({ ...env, ImageVersion: image }), true);
  assert.equal(JSON.stringify(env), before);
});

test("every host, event, approval and revision field is required", () => {
  for (const key of Object.keys(env)) {
    assert.equal(approved({ ...env, [key]: "unexpected" }), false, key);
    const missing = { ...env };
    delete missing[key];
    assert.equal(approved(missing), false, "missing " + key);
  }
  assert.equal(approved(env, "linux"), false);
  assert.equal(approved(env, "darwin", "x64"), false);
  assert.equal(approved(env, "darwin", "arm64", wrapper), false);
  assert.equal(
    approved(env, "darwin", "arm64", productSource, "15.8.1"),
    false,
  );
  assert.equal(
    approved(env, "darwin", "arm64", productSource, "15.8.2", "24H231"),
    false,
  );
  assert.equal(
    approved(
      env,
      "darwin",
      "arm64",
      productSource,
      "15.8.2",
      "24H232",
      productSource,
    ),
    false,
  );
  assert.equal(approved({ ...env, GITHUB_SHA: productSource }), false);
});

test("generated caller changes exactly one import, preserving every native assertion", () => {
  const original = readFileSync(
    new URL("../../scripts/native-macos-smoke.js", import.meta.url),
    "utf8",
  );
  const pins = JSON.parse(
    readFileSync(new URL("candidate.json", import.meta.url)),
  );
  const adapted = adaptCaller(original);
  const sha = (value) => createHash("sha256").update(value).digest("hex");
  assert.equal(sha(original), pins.nativeCallerSha256);
  assert.equal(sha(adapted), pins.generatedCallerSha256);
  assert.equal(
    adapted.replace(
      'import { approvedQaNativeHost as approvedNativeHost } from "../../ci/retained-qa/qa-host.js";',
      'import { approvedNativeHost } from "./native-host.js";',
    ),
    original,
  );
  assert.throws(() => adaptCaller("no matching import"));
  assert.throws(() => adaptCaller(original + original));
});
