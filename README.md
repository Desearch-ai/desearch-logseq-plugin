# Desearch for Logseq

Search the web from Logseq and insert cited links beside your selected block. Bring your own [Desearch API key](https://console.desearch.ai/api-keys).

## Supported host

The release targets **Logseq Desktop 2.0.2, macOS ARM64**, with **@logseq/libs 0.3.6**. Compatibility with other Logseq releases, operating systems and mobile clients has not been verified.

## Build and load

Use Node.js **24.16.0** and npm **11.13.0**:

```sh
npm ci
npm test
npm run lint
npm run build
npm run package
```

Packaging also requires Python 3. It creates `artifacts/desearch-logseq-plugin-0.1.0.zip` and its SHA-256 file, including corresponding source. Extract that ZIP to a new folder. In Logseq, enable Developer mode under Settings, open Plugins, choose **Load unpacked plugin**, and select that extracted folder. This is a local installation; a marketplace release is not currently available.

## Use

1. Open the plugin's settings and enter your own Desearch API key.
2. Open the context menu on the block where you want references, then choose **Desearch: search and cite**. This preserves the insertion target when editor focus changes.
3. For search only, you can also open **Desearch: search the web** from the command palette or use the toolbar search icon. Insertion is available only when the host supplies one selected block.
4. Enter a query and choose **Search**. Review the titled links and snippets.
5. Choose **Insert cited results** to add the links in a new block beside the selected block. Searching itself does not write to your graph.

Close the panel with **Close** or Escape. If insertion is unavailable, reopen from the destination block’s context menu.

## Data and credentials

The plugin sends your query and API key to **https://mcp.desearch.ai/mcp**, using the `web-search` MCP tool. Calls use your Desearch balance. It sends no graph contents. It has no telemetry, automatic searches or background indexing.

Logseq stores plugin settings on disk. The settings key is not an encrypted vault: keep it out of shared or synced settings, use a dedicated key, and revoke it in Desearch when needed. The plugin does not log keys, raw transport exceptions or server error bodies. Authentication failures show a generic settings message. Search results are external content; review links before opening or inserting them.

## Verification

`npm test` covers MCP initialization/session handling, JSON and SSE decoding, safe citations and canary no-echo behavior. A live call can be run without putting a key in a command or file:

```sh
npm run smoke:live
```

Supply `DESEARCH_QA_API_KEY` through your secret manager's environment injection. The command saves titled results and a sanitized invalid-key outcome in `verification/live-smoke.json`. Never commit that directory. Native installation and graph insertion must also be checked on the supported host; mocked transport tests do not establish host compatibility.

The manual workflow in `.github/workflows/native-macos.yml`, mirrored in `ci/native-macos.yml`, describes an isolated GitHub-hosted macOS ARM64 smoke that installs the packaged ZIP, uses the block context menu, checks real search and insertion, and scans invalid-key output. `scripts/native-macos-smoke.js` refuses local execution and unapproved or drifted host/source pins. The workflow requires an approved private CI host, exact source and host pins, and a provisioned QA secret. Its first attempt stopped before native launch because the allocated image differed from the pin; no native-host pass is claimed yet.

## Licensing and source

The distributed package containing the Logseq JavaScript SDK is handled under **AGPL-3.0-or-later**, with corresponding source. It must not be described as an MIT package. Original Desearch code, standing alone, is available under the MIT terms in `LICENSE-original-code`.

See `THIRD-PARTY.md` for the exact SDK provenance, component notices and corresponding-source instructions. Preserve all bundled license texts and source with any distribution.
