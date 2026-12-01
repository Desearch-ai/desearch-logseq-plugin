// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
import { _electron as electron } from "playwright";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { approvedNativeHost } from "./native-host.js";

const commit = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const osVersion =
  process.platform === "darwin"
    ? execFileSync("sw_vers", ["-productVersion"], { encoding: "utf8" }).trim()
    : "";
const osBuild =
  process.platform === "darwin"
    ? execFileSync("sw_vers", ["-buildVersion"], { encoding: "utf8" }).trim()
    : "";
if (
  !approvedNativeHost(
    process.env,
    process.platform,
    process.arch,
    commit,
    osVersion,
    osBuild,
  )
) {
  throw new Error(
    "Native GUI launch refused: approved isolated macOS CI host, image and source pins required.",
  );
}
const key = process.env.DESEARCH_QA_API_KEY;
if (!key) throw new Error("QA credential environment injection required.");
const canary = "invalid-" + randomUUID();
const root = process.cwd();
const temp = path.join(process.env.RUNNER_TEMP, "logseq-native");
const home = path.join(temp, "home");
const profile = path.join(temp, "profile");
const output = path.join(root, "verification");
const archive = await readFile(path.join(temp, "Logseq.zip"));
assert.equal(
  createHash("sha256").update(archive).digest("hex"),
  "ffd6e086ba6f68a4748f80eaa8b38244a9cf78b05c076343d75e0230fe9440b4",
);
await mkdir(home, { recursive: true });
await mkdir(output, { recursive: true });
const childEnv = { ...process.env };
delete childEnv.DESEARCH_QA_API_KEY;
let app;
let stage = "launch";
const consoleMessages = [];
try {
  app = await electron.launch({
    executablePath: path.join(temp, "runtime/Logseq.app/Contents/MacOS/Logseq"),
    args: ["--user-data-dir=" + profile],
    env: childEnv,
    timeout: 45000,
  });
  await app.evaluate(({ app }, home) => app.setPath("home", home), home);
  assert.equal(await app.evaluate(({ app }) => app.getVersion()), "2.0.2");
  const page = await app.firstWindow();
  page.on("console", (message) => consoleMessages.push(message.text()));
  await page.waitForFunction(() => document.body.innerText.length > 50, {
    timeout: 45000,
  });
  stage = "installation";
  // Load the extracted candidate ZIP, not the repository's source directory.
  const installed = path.join(temp, "installed");
  execFileSync("ditto", [
    "-x",
    "-k",
    path.join(root, "artifacts/desearch-logseq-plugin-0.1.0.zip"),
    installed,
  ]);
  const buildInfo = JSON.parse(
    await readFile(path.join(installed, "BUILD-INFO.json")),
  );
  assert.equal(buildInfo.sourceCommit, commit);
  assert.equal(buildInfo.dirty, false);
  await page.evaluate((url) => LSPluginCore.register({ url }), installed);
  assert.equal(
    await page.evaluate(() => LSPluginCore._options.localUserConfigRoot),
    path.join(home, ".logseq"),
  );
  await page.waitForFunction(() =>
    Boolean(document.querySelector('iframe[src*="/external/"]')),
  );
  const frame = page
    .frames()
    .find((frame) => frame.url().includes("/external/"));
  assert.ok(frame);
  await frame.waitForFunction(() => Boolean(window.logseq?.settings));
  stage = "block-context-action";
  const selected = await frame.evaluate(async () => {
    const page = await logseq.Editor.createPage(
      "Desearch verification " + Date.now(),
      {},
      { createFirstBlock: false, redirect: true },
    );
    const block = await logseq.Editor.appendBlockInPage(
      page.uuid,
      "Reference target",
    );
    await logseq.Editor.editBlock(block.uuid);
    return { page: page.uuid, block: block.uuid };
  });
  await page
    .locator(`[blockid="${selected.block}"] .bullet-container`)
    .first()
    .click({ button: "right" });
  await page.getByText("Desearch: search and cite", { exact: true }).click();
  await frame.locator("#query").fill("Logseq official documentation plugins");
  await frame.locator("#submit").click();
  await frame
    .locator("#status")
    .filter({ hasText: "Add your Desearch API key" })
    .waitFor();
  // Keep the verification key only in memory; persistent settings entry remains a separate manual check.
  await frame.evaluate((key) => {
    logseq.settings.apiKey = key;
  }, key);
  const rawResponses = [];
  page.on("response", async (response) => {
    if (response.url() !== "https://mcp.desearch.ai/mcp") return;
    try {
      if (JSON.parse(response.request().postData()).method === "tools/call") {
        rawResponses.push({
          status: response.status(),
          body: await response.text(),
        });
      }
    } catch {
      /* Transport failures are checked through controlled UI messages. */
    }
  });
  const before = await frame.evaluate(
    (uuid) => logseq.Editor.getPageBlocksTree(uuid),
    selected.page,
  );
  stage = "live-search";
  await frame.locator("#submit").click();
  await frame.waitForFunction(
    () => !document.querySelector("#submit").disabled,
    { timeout: 90000 },
  );
  const links = await frame
    .locator("#results a")
    .evaluateAll((elements) =>
      elements.map((a) => ({ title: a.textContent, url: a.href })),
    );
  assert.ok(
    links.length &&
      links.every((link) => link.title && /^https?:/.test(link.url)),
  );
  const afterSearch = await frame.evaluate(
    (uuid) => logseq.Editor.getPageBlocksTree(uuid),
    selected.page,
  );
  assert.deepEqual(afterSearch, before);
  assert.ok(rawResponses.length, "Raw live tool response required");
  // Capture the valid response before an invalid key is ever used.
  const validResponses = structuredClone(rawResponses);
  await page.screenshot({ path: path.join(output, "native-results.png") });
  stage = "citation-insertion";
  await frame.locator("#insert").click();
  await frame
    .locator("#status")
    .filter({ hasText: "Inserted cited links" })
    .waitFor();
  const afterInsert = await frame.evaluate(
    (uuid) => logseq.Editor.getPageBlocksTree(uuid),
    selected.page,
  );
  assert.ok(JSON.stringify(afterInsert).includes(links[0].url));
  stage = "invalid-key";
  await frame.evaluate((canary) => {
    logseq.settings.apiKey = canary;
  }, canary);
  await frame.locator("#submit").click();
  await frame.waitForFunction(
    () => !document.querySelector("#submit").disabled,
    { timeout: 90000 },
  );
  const invalidKeyStatus = await frame.locator("#status").innerText();
  assert.match(invalidKeyStatus, /rejected the API key/);
  assert.equal(await frame.locator("#results a").count(), 0);
  await frame.evaluate(() => {
    logseq.settings.apiKey = "";
  });
  stage = "secret-scan";
  const record = JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      sourceCommit: commit,
      host: "2.0.2",
      sdk: "0.3.6",
      image: process.env.ImageVersion,
      installedFromZip: true,
      blockContextMenu: true,
      persistentSettingsEntryVerified: false,
      missingKey: true,
      links,
      rawToolResponses: validResponses,
      graphUnchangedUntilInsert: true,
      insertionVerified: true,
      invalidKeyStatus,
    },
    null,
    2,
  );
  for (const value of [
    record,
    ...consoleMessages,
    JSON.stringify(rawResponses),
  ]) {
    assert.ok(
      !value.includes(key) && !value.includes(canary),
      "Secret output suppressed",
    );
  }
  await writeFile(path.join(output, "native-critical.json"), record + "\n");
  await app.close();
  app = undefined;
  let scannedFiles = 0;
  async function scan(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) await scan(file);
      else if (entry.isFile()) {
        const bytes = await readFile(file);
        assert.ok(
          !bytes.includes(Buffer.from(key)) &&
            !bytes.includes(Buffer.from(canary)),
          "Secret output suppressed",
        );
        scannedFiles++;
      }
    }
  }
  await scan(home);
  await scan(profile);
  await scan(output);
  await writeFile(
    path.join(output, "native-secret-scan.json"),
    JSON.stringify(
      {
        realKeyAbsent: true,
        canaryAbsent: true,
        scannedFiles,
        scopes: [
          "isolated home",
          "isolated profile",
          "verification artifacts",
          "renderer console and MCP response bodies",
        ],
      },
      null,
      2,
    ) + "\n",
  );
  console.log("Native macOS verification passed; sanitized artifacts saved.");
} catch {
  // Playwright/transport exceptions can include evaluated arguments: never print them.
  await rm(path.join(output, "native-critical.json"), { force: true });
  await rm(path.join(output, "native-results.png"), { force: true });
  await writeFile(
    path.join(output, "native-failure.json"),
    JSON.stringify({
      stage,
      passed: false,
      detail: "Raw exception withheld; no credential detail emitted.",
    }) + "\n",
  );
  process.exitCode = 1;
  console.error(
    "Native macOS verification failed at controlled stage: " + stage,
  );
} finally {
  if (app) await app.close().catch(() => {});
}
