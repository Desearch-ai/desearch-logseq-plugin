# Desearch for Logseq 0.1.0

Search the web from Logseq and insert cited links beside your selected block. Requires your own Desearch API key; calls use your Desearch balance.

The plugin runtime and executable source are unchanged from the product tested on Logseq Desktop 2.0.2 database graphs, macOS ARM64, with @logseq/libs 0.3.6. This release builds a fresh ZIP from the reviewed `v0.1.0` tag. That newly generated archive has not undergone a separate native test; README and build metadata differ from the original tested archive. The release build generates `release-provenance.json` with the actual source commit, ZIP digest, build run and comparison results. The ZIP, checksum and provenance become available after the release build succeeds; a release entry alone is not a completed build. The build appends its actual source commit, SHA-256 and run link below after attaching and reading back the assets.

Only database graphs are supported; file graphs and other hosts are unverified. Key save, plugin reload and clear were tested; persistence across a full application restart was not tested. Keys are stored in plaintext localStorage in the local profile. Clearing is logical removal and does not guarantee secure disk erasure.

Download `desearch-logseq-plugin-0.1.0.zip` and its `.sha256` file. Verify the checksum, extract the ZIP to a new folder, and use Logseq's **Load unpacked plugin** in Developer mode. Follow the repository README for usage. Marketplace availability depends on catalog review.

The combined package is distributed under AGPL-3.0-or-later with corresponding source and license notices. Original Desearch code standing alone uses MIT terms; see the included license files and THIRD-PARTY.md.
