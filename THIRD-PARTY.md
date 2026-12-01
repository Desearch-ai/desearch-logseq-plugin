# Components, licensing and corresponding source

The combined plugin package is distributed under AGPL-3.0-or-later, with the license text in `LICENSE`. Original Desearch code standing alone uses `LICENSE-original-code` (MIT). Preserve both sets of notices. Original files were added in 2026. The SDK sources are unmodified.

## Logseq JavaScript SDK

- Package: `@logseq/libs` **0.3.6**. Exact npm integrity is recorded in `package-lock.json` and `third-party/components.json`.
- Official source: [logseq/logseq commit dad8e9c84cd136dbacba24dc914c244731f064b2](https://github.com/logseq/logseq/commit/dad8e9c84cd136dbacba24dc914c244731f064b2), the upstream dependency-refresh and SDK 0.3.6 rebuild change.
- The package has no separate JavaScript SDK license field or grant. Its source root contains AGPL version 3, including the upstream section 7 Clojure-library exception. That exception is preserved verbatim; it is not a general plugin exception. The nested `libs/cljs-sdk/LICENSE` MIT notice applies to that separate nested component.
- Version 0.3.6 replaces the initially inspected 0.3.4 because upstream updated bundled DOMPurify and Lodash ES to address security advisories. The root license text is byte-identical at the two inspected source commits. The combined ZIP is not described as MIT.
- `third-party/source/logseq-libs-dad8e9c.tar.gz` contains the preferred SDK TypeScript source, its build configuration, upstream lockfile, documentation and root license. `logseq-libs-0.3.6.tgz` preserves the exact published npm distribution. The package's bundled DOMPurify and regenerator notices are retained under `third-party/licenses`.

## Inventory and source

`third-party/components.json` lists exact installed SDK dependencies, declared licenses, npm integrity and source archive names. `third-party/source` contains their published source archives; `third-party/licenses` preserves their supplied notices. DOMPurify is offered under Apache-2.0 or MPL-2.0; its license text is preserved. The SDK also embeds Babel regenerator helpers under MIT.

The ZIP contains `corresponding-source.tar.gz`: original plugin source, tests, build/package scripts, exact npm lockfile, this inventory, notices and SDK/dependency source archives. Recipients may modify and rebuild it. Do not remove corresponding source or applicable notices when conveying the package. Supply the source alongside every conveyed binary. Modified versions must carry notices of the changes and dates; preserve recipients' AGPL rights. If a modified covered version is operated for remote network interaction, provide its corresponding source as required by AGPL section 13.

## Build the plugin

Extract `corresponding-source.tar.gz` into a clean directory. With Node 24.16.0, npm 11.13.0 and Python 3, run the README build commands. `npm ci` verifies exact npm integrity. `npm run build` bundles the preserved published SDK distribution with the original plugin code. Packaging records the source Git commit when run from a checkout. A source-only extraction can run install/test/lint/build; for packaging, initialize a local Git repository and commit the extracted files first.

Run `sh scripts/rebuild-sdk.sh` to reconstruct the SDK from its preferred source. The upstream standalone build needs Node type declarations from its parent project. `third-party/sdk-rebuild` supplies the upstream package and lockfile with only the build dependency `@types/node@24.10.1` added. No SDK TypeScript was changed. The reconstruction uses pnpm 10.33.0 and produces SDK SHA-256 `5cecff1448f4b13ac8fe305a795c298b425df7813be02a956d80cc71714ac8dd`, byte-identical to the published 0.3.6 bundle. The ordinary plugin build consumes that exact published bundle. Full native-host plugin verification is still pending.
