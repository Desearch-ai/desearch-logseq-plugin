# Desearch for Logseq

Search the web from Logseq and insert cited links beside your selected block. Bring your own [Desearch API key](https://console.desearch.ai/api-keys).

## Supported host

The release targets **Logseq Desktop 2.0.2 database graphs, macOS ARM64**, with **@logseq/libs 0.3.6**. Only database graphs are supported for this release. Compatibility with file graphs, other Logseq releases, operating systems and mobile clients has not been verified.

![Desearch search results in Logseq](docs/desearch-search.png)

## Build and load

Use Node.js **24.16.0** and npm **11.13.0**:

```sh
npm ci
npm test
npm run lint
npm run build
npm run package
```

Packaging also requires Python 3. It creates `artifacts/desearch-logseq-plugin-0.1.0.zip` and its SHA-256 file, including corresponding source. Extract that ZIP to a new folder. In Logseq, enable Developer mode under Settings, open Plugins, choose **Load unpacked plugin**, and select that extracted folder. Marketplace installation depends on catalog review. The version 0.1.0 GitHub release builds a fresh ZIP from its reviewed tag. Verify the asset's SHA-256 against the checksum file and release provenance before extracting. The release runtime/source is unchanged from the native-tested product; the newly generated ZIP itself has not undergone a separate native test. See [release provenance](release/README.md).

## Use

1. Open Desearch from the toolbar or command palette, choose **API key settings**, enter your own key and choose **Save key**. The password field clears after saving. Use **Clear saved key** to remove it from the plugin's storage.
2. Open the context menu on the block where you want references, then choose **Desearch: search and cite**. This preserves the insertion target when editor focus changes.
3. For search only, you can also open **Desearch: search the web** from the command palette or use the toolbar search icon. Insertion is available only when the host supplies one selected block.
4. Enter a query and choose **Search**. Review the titled links and snippets.
5. Choose **Insert cited results** to add the links in a new block beside the selected block. Searching itself does not write to your graph.

Close the panel with **Close** or Escape. If insertion is unavailable, reopen from the destination block’s context menu.

## Data and credentials

When built from this source, the plugin sends your query and API key to **https://mcp.desearch.ai/mcp** and calls the `search-api` MCP tool. Calls use your Desearch balance. It sends no graph contents. It has no telemetry, automatic searches or background indexing.

The key is saved in namespaced browser localStorage in Logseq's local profile, outside Logseq's host settings schema. It survives plugin reloads and is not written to your graph. This is plaintext local storage, not an encrypted vault or an isolation boundary from other code in the same browser origin. Protect your device/profile, use a dedicated key and revoke it in Desearch when needed. Clearing removes the active entry; it does not guarantee secure disk erasure. The plugin does not log keys, raw transport exceptions or server error bodies. Authentication failures show a generic settings message. Search results are external content; review links before opening or inserting them.

## Verification

Version 0.1.0 was tested on Logseq Desktop 2.0.2 on macOS ARM64 with @logseq/libs 0.3.6. The tested package was installed from its ZIP. Search results, explicit cited insertion, missing and invalid API key handling, and key save, plugin reload and clear were verified. Persistence across a full application restart was not tested. Compatibility with other hosts has not been verified.

## Licensing and source

The distributed package containing the Logseq JavaScript SDK is handled under **AGPL-3.0-or-later**, with corresponding source. It must not be described as an MIT package. Original Desearch code, standing alone, is available under the MIT terms in `LICENSE-original-code`.

See `THIRD-PARTY.md` for the exact SDK provenance, component notices and corresponding-source instructions. Preserve all bundled license texts and source with any distribution.
