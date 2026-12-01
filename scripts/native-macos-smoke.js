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
const fragments = [key, canary, key.slice(0, 16), canary.slice(0, 16)];
const root = process.cwd();
const sdkVersion = JSON.parse(
  await readFile(path.join(root, "node_modules/@logseq/libs/package.json")),
).version;
const playwrightVersion = JSON.parse(
  await readFile(path.join(root, "node_modules/playwright/package.json")),
).version;
assert.equal(sdkVersion, "0.3.6");
assert.equal(playwrightVersion, "1.61.1");
assert.equal(process.version, "v24.16.0");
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
  const installedZipSha256 = createHash("sha256")
    .update(
      await readFile(
        path.join(root, "artifacts/desearch-logseq-plugin-0.1.0.zip"),
      ),
    )
    .digest("hex");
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
  let frame = page.frames().find((frame) => frame.url().includes("/external/"));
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
  // Use exactly the public input and storage path; no host settings mutation.
  async function checkHostLogs() {
    const clean = await page.evaluate((fragments) => {
      const logs = JSON.stringify(
        LSPluginCore.getPluginLogs("desearch-logseq-plugin"),
      );
      const settings = JSON.stringify(
        LSPluginCore.ensurePlugin("desearch-logseq-plugin").settings?.toJSON(),
      );
      return fragments.every(
        (value) => !logs.includes(value) && !settings.includes(value),
      );
    }, fragments);
    assert.ok(
      consoleMessages.every((message) =>
        fragments.every((value) => !message.includes(value)),
      ),
      "Secret output suppressed",
    );
    assert.ok(clean, "Secret output suppressed");
  }
  async function saveKey(value) {
    await frame.locator("#settings").click();
    await frame.locator("#api-key").fill(value);
    await frame.locator("#key-form button[type=submit]").click();
    await frame
      .locator("#key-status")
      .filter({ hasText: "An API key is saved" })
      .waitFor();
    assert.equal(await frame.locator("#api-key").inputValue(), "");
    await checkHostLogs();
    await frame.locator("#settings").click();
  }
  async function reloadAndCheck(value) {
    await page.evaluate(() => LSPluginCore.reload("desearch-logseq-plugin"));
    await page.waitForFunction(() =>
      Boolean(document.querySelector('iframe[src*="/external/"]')),
    );
    frame = page.frames().find((item) => item.url().includes("/external/"));
    assert.ok(frame);
    await frame.locator("#settings").waitFor({ state: "attached" });
    const persisted = await frame.evaluate(
      (value) =>
        localStorage.getItem("desearch-logseq-plugin.api-key.v1") === value,
      value,
    );
    assert.ok(persisted, "Credential persistence check failed");
    await checkHostLogs();
  }
  async function openTarget() {
    await page
      .locator(`[blockid="${selected.block}"] .bullet-container`)
      .first()
      .click({ button: "right" });
    await page.getByText("Desearch: search and cite", { exact: true }).click();
    await frame.locator("#query").fill("Logseq official documentation plugins");
  }
  stage = "persistent-canary-save-reload";
  await saveKey(canary);
  await reloadAndCheck(canary);
  await openTarget();
  await frame.locator("#settings").click();
  await frame.locator("#clear-key").click();
  await frame
    .locator("#key-status")
    .filter({ hasText: "No API key" })
    .waitFor();
  await checkHostLogs();
  await page.evaluate(() => LSPluginCore.reload("desearch-logseq-plugin"));
  frame = page.frames().find((item) => item.url().includes("/external/"));
  await frame.locator("#settings").waitFor({ state: "attached" });
  assert.equal(
    await frame.evaluate(() =>
      localStorage.getItem("desearch-logseq-plugin.api-key.v1"),
    ),
    null,
  );
  await openTarget();
  stage = "persistent-qa-save-reload";
  await saveKey(key);
  await reloadAndCheck(key);
  await openTarget();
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
  await saveKey(canary);
  await frame.locator("#submit").click();
  await frame.waitForFunction(
    () => !document.querySelector("#submit").disabled,
    { timeout: 90000 },
  );
  const invalidKeyStatus = await frame.locator("#status").innerText();
  assert.match(invalidKeyStatus, /rejected the API key/);
  assert.equal(await frame.locator("#results a").count(), 0);
  await frame.locator("#settings").click();
  await frame.locator("#clear-key").click();
  await frame
    .locator("#key-status")
    .filter({ hasText: "No API key" })
    .waitFor();
  await checkHostLogs();
  stage = "secret-scan";
  const record = JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      sourceCommit: commit,
      host: "2.0.2",
      sdk: sdkVersion,
      image: process.env.ImageVersion,
      installedFromZip: true,
      blockContextMenu: true,
      persistentSettingsEntryVerified: true,
      credentialStorage:
        "plugin namespaced localStorage; plaintext on isolated device",
      canarySaveReloadClearVerified: true,
      qaSaveReloadVerified: true,
      hostPluginLogsAndSettingsClean: true,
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
      fragments.every((fragment) => !value.includes(fragment)),
      "Secret output suppressed",
    );
  }
  await writeFile(path.join(output, "native-critical.json"), record + "\n");
  await app.close();
  app = undefined;
  let scannedFiles = 0;
  const intentionalStorageFiles = [];
  async function scan(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) await scan(file);
      else if (entry.isFile()) {
        const bytes = await readFile(file);
        const containsCredential = fragments.some(
          (value) =>
            bytes.includes(Buffer.from(value)) ||
            bytes.includes(Buffer.from(value, "utf16le")),
        );
        // Browser storage is the intended persistence destination, not a log.
        // LevelDB can retain old records after logical clear; do not claim erasure.
        const relative = path.relative(profile, file).split(path.sep).join("/");
        const intentional = /^Local Storage\/leveldb\/[^/]+$/.test(relative);
        if (containsCredential && intentional)
          intentionalStorageFiles.push(relative);
        else assert.ok(!containsCredential, "Secret output suppressed");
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
        credentialsAbsentOutsideIntentionalStorage: true,
        hostPluginLogsAndSettingsClean: true,
        intentionalStorageFiles,
        logicalClearVerified: true,
        secureDiskErasureClaimed: false,
        scannedFiles,
        scopes: [
          "isolated home",
          "isolated profile excluding namespaced credential localStorage database records",
          "host plugin log buffer and host settings after each save/reload/clear",
          "verification artifacts",
          "renderer console and MCP response bodies",
        ],
      },
      null,
      2,
    ) + "\n",
  );
  // Hash the very ZIP installed above; retain it with all members and build facts.
  const candidatePath = path.join(
    root,
    "artifacts/desearch-logseq-plugin-0.1.0.zip",
  );
  const members = JSON.parse(
    execFileSync(
      "python3",
      [
        "-c",
        "import sys,zipfile,hashlib,json; z=zipfile.ZipFile(sys.argv[1]); print(json.dumps({n:hashlib.sha256(z.read(n)).hexdigest() for n in sorted(z.namelist())}))",
        candidatePath,
      ],
      { encoding: "utf8" },
    ),
  );
  assert.equal(
    createHash("sha256")
      .update(await readFile(candidatePath))
      .digest("hex"),
    installedZipSha256,
  );
  for (const [name, hash] of Object.entries(members)) {
    assert.equal(
      createHash("sha256")
        .update(await readFile(path.join(installed, name)))
        .digest("hex"),
      hash,
    );
  }
  await writeFile(
    path.join(output, "tested-artifact.json"),
    JSON.stringify(
      {
        sourceCommit: commit,
        zip: "desearch-logseq-plugin-0.1.0.zip",
        zipSha256: createHash("sha256")
          .update(await readFile(candidatePath))
          .digest("hex"),
        members,
        build: buildInfo,
        toolchain: {
          node: process.version,
          npm: execFileSync("npm", ["--version"], { encoding: "utf8" }).trim(),
          playwright: playwrightVersion,
          sdk: sdkVersion,
        },
        runtime: {
          version: "2.0.2",
          archiveSha256: createHash("sha256").update(archive).digest("hex"),
          image: process.env.ImageVersion,
          osVersion,
          osBuild,
          arch: process.arch,
        },
        candidateOfRecord: true,
        localByteEqualityClaimed: false,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "Native macOS verification passed; exact tested ZIP and sanitized artifacts retained.",
  );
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
