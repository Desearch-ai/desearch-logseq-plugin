// Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
import "@logseq/libs";
import { searchWeb, publicError, resultMarkdown } from "./mcp.js";
import { insertionTarget } from "./target.js";

const $ = (id) => document.getElementById(id);
let target;
let results = [];
let busy = false;

function status(message) {
  $("status").textContent = message;
}
async function openSearch(blockUUID) {
  target = await insertionTarget(logseq.Editor, blockUUID).catch(
    () => undefined,
  );
  $("insert").disabled = !target;
  logseq.showMainUI({ autoFocus: true });
  $("query").focus();
}

function render() {
  $("results").replaceChildren();
  for (const result of results) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = result.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = result.title;
    const snippet = document.createElement("p");
    snippet.textContent = result.snippet;
    const url = document.createElement("small");
    url.textContent = result.url;
    item.append(link, snippet, url);
    $("results").append(item);
  }
  $("insert").hidden = !results.length;
  $("insert").disabled = !target;
}

async function main() {
  logseq.useSettingsSchema([
    {
      key: "apiKey",
      type: "string",
      default: "",
      title: "Desearch API key",
      description:
        "Your own key from console.desearch.ai. Logseq stores plugin settings on disk; keep them out of synced or shared graphs. The key is sent only to mcp.desearch.ai.",
    },
  ]);
  logseq.setMainUIInlineStyle({
    position: "fixed",
    zIndex: 1000,
    left: "10%",
    top: "10%",
    width: "80%",
    height: "80%",
    background: "transparent",
  });
  logseq.provideModel({ openSearch: () => openSearch() });
  logseq.App.registerCommandPalette(
    { key: "desearch-web-search", label: "Desearch: search the web" },
    () => openSearch(),
  );
  logseq.Editor.registerBlockContextMenuItem(
    "Desearch: search and cite",
    ({ uuid }) => openSearch(uuid),
  );
  logseq.App.registerUIItem("toolbar", {
    key: "desearch-search",
    template:
      '<a data-on-click="openSearch" title="Search with Desearch" aria-label="Search with Desearch" style="font-size:18px">⌕</a>',
  });
  $("close").addEventListener("click", () => logseq.hideMainUI());
  $("settings").addEventListener("click", () => {
    logseq.hideMainUI();
    logseq.showSettingsUI();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") logseq.hideMainUI();
  });
  $("search").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    $("submit").disabled = true;
    results = [];
    render();
    status("Searching…");
    try {
      results = await searchWeb({
        key: logseq.settings?.apiKey,
        query: $("query").value,
      });
      render();
      status(
        results.length
          ? `${results.length} results. ${target ? "Review the links before inserting." : "To insert, reopen from a block’s context menu: Desearch: search and cite."}`
          : "No titled results found. Try another query.",
      );
    } catch (error) {
      status(publicError(error));
    } finally {
      busy = false;
      $("submit").disabled = false;
    }
  });
  $("insert").addEventListener("click", async () => {
    if (!target) {
      status(
        "Open a block’s context menu and choose Desearch: search and cite to insert results.",
      );
      return;
    }
    $("insert").disabled = true;
    try {
      await logseq.Editor.insertBlock(
        target,
        results.map(resultMarkdown).join("\n"),
        { sibling: true },
      );
      status("Inserted cited links beside the selected block.");
    } catch {
      status("Could not insert results. Select a block and reopen Desearch.");
    } finally {
      $("insert").disabled = !target;
    }
  });
}
logseq
  .ready(main)
  .catch(() => status("Desearch could not start. Reload the plugin."));
