// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
// No GUI or credential: exercise the actual plugin key UI against extracted host logging.
import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { transformSync } from "esbuild";
const [archivePath, asarPath] = process.argv.slice(2);
if (!archivePath || !asarPath)
  throw Error("Pass pinned runtime ZIP and extracted app.asar paths.");
const archive = readFileSync(archivePath);
const archiveSha256 = createHash("sha256").update(archive).digest("hex");
if (
  archiveSha256 !==
  "ffd6e086ba6f68a4748f80eaa8b38244a9cf78b05c076343d75e0230fe9440b4"
)
  throw Error("Runtime pin mismatch");
const asar = readFileSync(asarPath);
const headerSize = asar.readUInt32LE(4),
  jsonSize = asar.readUInt32LE(12);
const header = JSON.parse(asar.subarray(16, 16 + jsonSize));
const entry = header.files.js.files["lsplugin.core.js"];
const bundle = asar.subarray(
  8 + headerSize + Number(entry.offset),
  8 + headerSize + Number(entry.offset) + entry.size,
);
execFileSync("python3", [
  "-c",
  "import sys,zipfile,hashlib; from pathlib import Path; a=zipfile.ZipFile(sys.argv[1]); n=[n for n in a.namelist() if n.endswith('/Contents/Resources/app.asar')]; assert len(n)==1; assert hashlib.sha256(a.read(n[0])).digest()==hashlib.sha256(Path(sys.argv[2]).read_bytes()).digest()",
  archivePath,
  asarPath,
]);
const code = transformSync(bundle.toString(), {
  minify: false,
  format: "esm",
}).code;
const logger = code.slice(
  code.indexOf("const Le = { DEBUG:"),
  code.indexOf("function Re(e3)"),
);
const handler = code.slice(
  code.indexOf("const a2 = async (e4, t4) => {"),
  code.indexOf('o2.on("change", a2);'),
);
if (
  !logger.includes("class je extends s") ||
  !handler.includes('r2.debug("settings changed", n3)')
)
  throw Error("Extraction shape changed");
const getter = code.slice(
  code.indexOf("getPluginLogs(e3) {"),
  code.indexOf("clearPluginLogs(e3) {"),
);
if (!getter.includes("this.getPluginLogger(e3)?.getEntries()"))
  throw Error("Host getter shape changed");
const plugin = readFileSync("plugin/credentials.js", "utf8");
const entryCode = readFileSync("plugin/index.js", "utf8");
if (
  /useSettingsSchema|updateSettings|showSettingsUI|logseq\.settings/.test(
    entryCode + plugin,
  )
)
  throw Error("Credential path touches host settings");
const compiled = transformSync(plugin, {
  format: "iife",
  globalName: "Credentials",
}).code;
const context = {
  s: EventEmitter,
  console: {
    debug() {
      throw Error("Unexpected console output");
    },
  },
  canary: "invalid-" + randomUUID(),
};
vm.createContext(context);
vm.runInContext(
  logger +
    compiled +
    `
 globalThis.check = async () => {
 const r2 = new je('PluginLocal'); let saves = 0;
 const ze = method => { if (method === 'save_plugin_user_settings') saves++; };
 ${handler}
 const host = { getPluginLogger: () => r2, ${getter} };
 await a2.call({id:'desearch-logseq-plugin'}, {apiKey:canary}, {apiKey:''});
 const positiveControl = host.getPluginLogs('desearch-logseq-plugin').some(e => e.message.includes(canary));
 // Separate logger fixture for new path; the official host code remains unmodified.
 const cleanLogger = new je('PluginLocal');
 const cleanHost = { getPluginLogger: () => cleanLogger, ${getter} };
 const before = saves, values = new Map(), elements = new Map();
 const storage = { getItem:k=>values.get(k), setItem:(k,v)=>values.set(k,v), removeItem:k=>values.delete(k) };
 const document = { getElementById(id) { if(!elements.has(id)) elements.set(id, {value:'',textContent:'',hidden:true,focus(){},addEventListener(e,fn){this[e]=fn;}}); return elements.get(id); } };
 const get = id => document.getElementById(id);
 Credentials.mountKeySettings(document, Credentials.credentialStore(()=>storage));
 get('api-key').value = canary;
 get('key-form').submit({preventDefault(){}});
 const saved = Credentials.credentialStore(()=>storage).read() === canary;
 Credentials.mountKeySettings(document, Credentials.credentialStore(()=>storage));
 const reloaded = get('key-status').textContent.includes('key is saved');
 const inputCleared = get('api-key').value === '';
 get('clear-key').click();
 const cleared = Credentials.credentialStore(()=>storage).read() === '';
 const echoed = cleanHost.getPluginLogs('desearch-logseq-plugin').some(e=>e.message.includes(canary));
 const uiEcho = [...elements.values()].some(e=>e.textContent.includes(canary) || e.value.includes(canary));
 return {positiveControlHostEcho:positiveControl,newPathSaved:saved,newControllerReloaded:reloaded,inputCleared,cleared,newPathHostLogEcho:echoed,newPathUiEcho:uiEcho,newPathHostPersistenceCalls:saves-before};
 };`,
  context,
);
const result = await context.check();
if (
  !result.positiveControlHostEcho ||
  !result.newPathSaved ||
  !result.newControllerReloaded ||
  !result.inputCleared ||
  !result.cleared ||
  result.newPathHostLogEcho ||
  result.newPathUiEcho ||
  result.newPathHostPersistenceCalls
)
  throw Error("Credential isolation check failed");
const sha = (value) => createHash("sha256").update(value).digest("hex");
console.log(
  JSON.stringify(
    {
      kind: "static extracted-code check; not native UI/persistence proof",
      runtime: "2.0.2",
      archiveSha256,
      asarMatchesPinnedArchive: true,
      hostBundleSha256: sha(bundle),
      loggerExtractSha256: sha(logger),
      settingsHandlerExtractSha256: sha(handler),
      pluginCredentialsSha256: sha(plugin),
      realCredentialUsed: false,
      nativeLaunch: false,
      ...result,
    },
    null,
    2,
  ),
);
