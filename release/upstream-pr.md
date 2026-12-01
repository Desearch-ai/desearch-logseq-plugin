# Add Desearch plugin

**Plugin GitHub repo URL:** https://github.com/Desearch-ai/desearch-logseq-plugin

Desearch searches the web from Logseq and lets the user explicitly insert cited links beside a selected block. It requires the user's own Desearch API key. Calls use the user's Desearch balance.

Supported and tested host: Logseq Desktop 2.0.2 database graphs, macOS ARM64. Only database graphs are supported for this release; file graphs and other hosts are unverified. The plugin uses the default sandbox (`effect: false`), has no background indexing or telemetry, and sends no graph contents.

## GitHub releases checklist

- [x] a legal [package.json](https://github.com/Desearch-ai/desearch-logseq-plugin/blob/2316edbd5ac471b58b2b6388ff25c6f2ab26030e/package.json) file.
- [ ] a valid CI workflow build action for GitHub releases.
- [ ] a release which includes a release zip package from a successful build.
- [x] a clear README file with an image showing the plugin in use.
- [x] a license in the LICENSE file.

The [release workflow](https://github.com/Desearch-ai/desearch-logseq-plugin/blob/main/.github/workflows/publish.yml) promotes the exact ZIP from the successful native build instead of rebuilding a replacement. The [release provenance](https://github.com/Desearch-ai/desearch-logseq-plugin/blob/main/release/README.md) explains the manual trigger and source pin. Version 0.1.0 retains product commit `2316edbd5ac471b58b2b6388ff25c6f2ab26030e` and ZIP SHA-256 `de53b69b0655636a9cba696e85c25b9a8c5b0eefb0de65d5349e6ddba5f4d5ed`.

Release: https://github.com/Desearch-ai/desearch-logseq-plugin/releases/tag/v0.1.0

ZIP: https://github.com/Desearch-ai/desearch-logseq-plugin/releases/download/v0.1.0/desearch-logseq-plugin-0.1.0.zip

Combined-package license: AGPL-3.0-or-later, with corresponding source and notices. Original standalone Desearch code is MIT. Keys are stored in plaintext localStorage in the local profile; full application restart persistence was not tested.
