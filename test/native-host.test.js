// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import { approvedNativeHost } from "../scripts/native-host.js";

test("native launch gate refuses local hosts, missing approval, drifted image, OS and source", () => {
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
  const approved = (
    candidate = env,
    platform = "darwin",
    arch = "arm64",
    commit = sha,
    version = "15.8.2",
    build = "24H232",
  ) => approvedNativeHost(candidate, platform, arch, commit, version, build);
  for (const image of ["20261123.0558.1", "20261130.0572.1"]) {
    assert.equal(approved({ ...env, ImageVersion: image }), true);
  }
  assert.equal(approved(env, "darwin", "arm64", sha, "15.8.1"), false);
  assert.equal(
    approved(env, "darwin", "arm64", sha, "15.8.2", "24H231"),
    false,
  );
  assert.equal(approved(env, "darwin", "arm64", sha, "", ""), false);
  assert.equal(approved({}), false);
  assert.equal(approved(env, "linux"), false);
  assert.equal(approved(env, "darwin", "x64"), false);
  for (const key of Object.keys(env)) {
    assert.equal(
      approved({ ...env, [key]: "unexpected" }, "darwin", "arm64", sha),
      false,
      key,
    );
  }
  assert.equal(approved(env, "darwin", "arm64", "b".repeat(40)), false);
});
