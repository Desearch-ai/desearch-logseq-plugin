// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const productSource = "2316edbd5ac471b58b2b6388ff25c6f2ab26030e";
const wrapperRoot = fileURLToPath(new URL("../../", import.meta.url));

// Preserve every original host predicate; bind the distinct workflow and product
// revisions separately. Read the real wrapper checkout, never rewrite CI env.
export function approvedQaNativeHost(
  env,
  platform,
  arch,
  commit,
  osVersion,
  osBuild,
  wrapperCommit = execFileSync(
    "git",
    ["-C", wrapperRoot, "rev-parse", "HEAD"],
    {
      encoding: "utf8",
    },
  ).trim(),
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
    env.EXPECTED_SOURCE_SHA === productSource &&
    commit === productSource &&
    /^[0-9a-f]{40}$/.test(env.EXPECTED_WORKFLOW_SHA || "") &&
    env.GITHUB_SHA === env.EXPECTED_WORKFLOW_SHA &&
    wrapperCommit === env.EXPECTED_WORKFLOW_SHA &&
    wrapperCommit !== productSource &&
    env.GITHUB_EVENT_NAME === "workflow_dispatch" &&
    env.GITHUB_RUN_ATTEMPT === "1" &&
    env.GITHUB_REF === "refs/heads/oto/logseq-retained-qa"
  );
}
