// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import { approvedNativeHost } from "../scripts/native-host.js";

test("native launch gate refuses local hosts, missing approval, drifted image and source", () => {
  const sha = "a".repeat(40);
  const env = {
    GITHUB_ACTIONS: "true",
    RUNNER_ENVIRONMENT: "github-hosted",
    GITHUB_REPOSITORY: "Desearch-ai/desearch-logseq-plugin",
    RUNNER_OS: "macOS",
    RUNNER_ARCH: "ARM64",
    LOGSEQ_NATIVE_CI_APPROVED: "approved",
    ImageVersion: "20261130.0572.1",
    EXPECTED_SOURCE_SHA: sha,
    GITHUB_SHA: sha,
  };
  assert.equal(approvedNativeHost(env, "darwin", "arm64", sha), true);
  assert.equal(approvedNativeHost({}, "darwin", "arm64", sha), false);
  assert.equal(approvedNativeHost(env, "linux", "arm64", sha), false);
  assert.equal(approvedNativeHost(env, "darwin", "x64", sha), false);
  for (const key of Object.keys(env)) {
    assert.equal(
      approvedNativeHost(
        { ...env, [key]: "unexpected" },
        "darwin",
        "arm64",
        sha,
      ),
      false,
      key,
    );
  }
  assert.equal(
    approvedNativeHost(env, "darwin", "arm64", "b".repeat(40)),
    false,
  );
});
