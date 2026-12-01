# Add Desearch plugin

**Plugin GitHub repo URL:** https://github.com/Desearch-ai/desearch-logseq-plugin

Desearch searches the web from Logseq and lets the user explicitly insert cited links beside a selected block. It requires the user's own Desearch API key. Calls use the user's Desearch balance.

Supported and tested product host: Logseq Desktop 2.0.2 database graphs, macOS ARM64. Only database graphs are supported; file graphs and other hosts are unverified. The plugin uses the default sandbox (`effect: false`), has no background indexing or telemetry, and sends no graph contents.

## GitHub releases checklist

- [x] a legal [package.json](https://github.com/Desearch-ai/desearch-logseq-plugin/blob/v0.1.0/package.json) file.
- [x] a valid CI workflow build action for GitHub releases.
- [ ] a release which includes a release zip package from a successful build.
- [x] a clear README file with an image showing the plugin in use.
- [x] a license in the LICENSE file.

The [release workflow](https://github.com/Desearch-ai/desearch-logseq-plugin/blob/v0.1.0/.github/workflows/publish.yml) builds and packages the tagged source when its release is published, then attaches the ZIP, checksum and provenance. The [release provenance documentation](https://github.com/Desearch-ai/desearch-logseq-plugin/blob/v0.1.0/release/README.md) describes the build and verification. The runtime and executable source match the accepted native-tested product; the newly generated ZIP itself has not undergone a separate native test.

Release: https://github.com/Desearch-ai/desearch-logseq-plugin/releases/tag/v0.1.0

ZIP: https://github.com/Desearch-ai/desearch-logseq-plugin/releases/download/v0.1.0/desearch-logseq-plugin-0.1.0.zip

Provenance: https://github.com/Desearch-ai/desearch-logseq-plugin/releases/download/v0.1.0/release-provenance.json

Combined-package license: AGPL-3.0-or-later, with corresponding source and notices. Original standalone Desearch code is MIT. Keys are stored in plaintext localStorage in the local profile; full application restart persistence was not tested.
