// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
export function approvedNativeHost(
  env,
  platform,
  arch,
  commit,
  osVersion,
  osBuild,
) {
  return (
    platform === "darwin" &&
    arch === "arm64" &&
    env.GITHUB_ACTIONS === "true" &&
    env.RUNNER_ENVIRONMENT === "github-hosted" &&
    env.GITHUB_REPOSITORY === "Desearch-ai/desearch-logseq-plugin" &&
    env.RUNNER_OS === "macOS" &&
    env.RUNNER_ARCH === "ARM64" &&
    env.LOGSEQ_NATIVE_CI_APPROVED === "approved" &&
    ["20261123.0558.1", "20261130.0572.1"].includes(env.ImageVersion) &&
    osVersion === "15.8.2" &&
    osBuild === "24H232" &&
    /^[0-9a-f]{40}$/.test(env.EXPECTED_SOURCE_SHA || "") &&
    env.GITHUB_SHA === env.EXPECTED_SOURCE_SHA &&
    commit === env.EXPECTED_SOURCE_SHA
  );
}
