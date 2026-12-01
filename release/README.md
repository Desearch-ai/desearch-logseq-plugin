# Version 0.1.0 release provenance

The release binary is the unchanged ZIP built and native-tested from product commit `2316edbd5ac471b58b2b6388ff25c6f2ab26030e`. The `v0.1.0` tag must point to that exact commit. Documentation and release automation are reviewed separately and can be newer than the binary.

- Package: `desearch-logseq-plugin-0.1.0.zip`
- SHA-256: `de53b69b0655636a9cba696e85c25b9a8c5b0eefb0de65d5349e6ddba5f4d5ed`
- Successful build and native test: [run 46559442262, attempt 1](https://github.com/Desearch-ai/desearch-logseq-plugin/actions/runs/46559442262)
- Retained build artifact ID: `15445301342`
- Independent native verification: [run 46568805466, attempt 1](https://github.com/Desearch-ai/desearch-logseq-plugin/actions/runs/46568805466)

The combined package includes corresponding source and license notices. Its frozen README predates the final native verification and the updated repository screenshot. Use the repository README for current instructions and host limitations. Rebuilding locally does not reproduce the retained ZIP identity and must not replace the reviewed release asset.

## Verify without publishing

Requires Python 3, Git, GitHub CLI, `unzip` and `shasum`, with authenticated read access while the repository is private. Run from this repository checkout:

```sh
bash release/prepare.sh --verify
```

This downloads the exact successful CI artifact, checks its pinned archive digest, source/run/attempt/artifact identities and expiry, extracts only the retained plugin ZIP, and checks its digest, 31 ZIP members and all 67 corresponding-source files against the product Git objects. It makes no repository writes and never launches Logseq. An expired or missing artifact stops preparation. It must not trigger a rebuild or substitute another artifact.

For offline checking of a retained copy:

```sh
python3 release/verify.py /path/to/desearch-logseq-plugin-0.1.0.zip --repo-root .
```

## Release mechanism

The native workflow already ran the clean install, tests, lint, build and package steps successfully. `.github/workflows/publish.yml` promotes that successful build instead of building another binary. It is manually dispatched from the reviewed default-branch automation commit. A `release` or tag trigger would use the old tagged product commit, which deliberately has no publish workflow. This is a retained-build promotion workflow, rather than an automatic rebuild when a release is created.

Before any publication, the release owner must have the required final payload review and exact-version approval, merge the reviewed product and documentation, verify public repository visibility, and create the lightweight `v0.1.0` tag at the product commit above. Public links must be checked before a catalog submission.

The workflow remains disabled unless `LOGSEQ_RELEASE_PREPARATION_SHA` equals the reviewed default-branch commit. Verification is the default input. Publication additionally requires `publish=true` and repository variable `LOGSEQ_RELEASE_APPROVED` equal to the product commit, a colon, and the ZIP SHA-256 shown above. The equivalent local release command is `bash release/prepare.sh --publish` with that same environment gate, using the reviewed automation checkout. Only the already authorized release actor should run it. No native CI job or API key is involved.

The script refuses private visibility, a wrong tag, an existing version release, failed/changed build provenance or any digest/source mismatch. It creates a draft release with the verified ZIP and `release/notes.md`, downloads the attached asset and checks its digest, then publishes that release. Any failure after draft creation requires inspection of the existing release before another action; do not retry blindly or overwrite assets. Clear the release approval variables after the attempt.

The marketplace checklist's successful-build ZIP is supplied by the retained native build. The release workflow is a deliberate promotion variant of the marketplace example. Marketplace maintainers decide acceptance; this documentation does not claim catalog approval or a successful publication run.

## Catalog support flags

The [official marketplace](https://github.com/logseq/marketplace#how-to-submit-your-plugin) defines `supportsDB` as database graph support and `supportsDBOnly` as support limited to database graphs. `release/manifest.json` sets both to `true`: database graphs on Logseq Desktop 2.0.2 macOS ARM64 are the only supported release scope. It makes no file-graph, web or other-host compatibility claim. `supportsDBOnly` expresses the supported scope, not a claim that all other hosts have been tested and found broken. The [2.0.2 release notes](https://github.com/logseq/logseq/releases/tag/2.0.2) identify that host as the DB version.

## Review checks

Run `RETAINED_PACKAGE_PATH=/path/to/desearch-logseq-plugin-0.1.0.zip python3 -m unittest discover -s release -p 'test_*.py'` to check retained-source identity, changed-binary rejection, failed/drifted build rejection, publication gating and invalid modes. Run `actionlint .github/workflows/publish.yml` and `bash -n release/prepare.sh` for workflow and shell validation.

`release/upstream-pr.md` is a private submission payload for review. Its release-related checkboxes remain unchecked until the release workflow and public release asset are verified. The README/license boxes describe files present on this preparation branch; default-branch/public-link availability must also be read back after merging. Do not submit this payload with unmet checks.
