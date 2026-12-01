# Version 0.1.0 release provenance

The `v0.1.0` tag must point to the exact reviewed workflow-bearing commit, descended from product `2316edbd5ac471b58b2b6388ff25c6f2ab26030e`. Its plugin runtime, executable source, build/package scripts, dependency pins and licenses are unchanged. The repository README and release automation are updated separately. The original native-tested ZIP is a comparison baseline, not this release's required digest. `release/baseline.json` records that comparison archive and all member hashes.

The package script embeds the checked-out commit in `BUILD-INFO.json`. Therefore this newly generated ZIP has a different digest. Its README, README within corresponding source, and BUILD-INFO are the only allowed archive content differences. The 28 remaining archive members, including `dist/index.js`, must equal the original native-tested archive. All 67 corresponding-source files must match the tagged checkout; all except README must also equal the accepted product. Release automation and screenshot files are outside the unchanged package script's archive selection.

Original native product verification: [run 46559442262](https://github.com/Desearch-ai/desearch-logseq-plugin/actions/runs/46559442262) and [independent run 46568805466](https://github.com/Desearch-ai/desearch-logseq-plugin/actions/runs/46568805466). These test the accepted runtime/product. A local candidate or freshly built release ZIP has not itself undergone another native test. No native job, external API call or key is required for this release build.

## Build and verify locally

Use a clean checkout of the exact reviewed head, Node 24.16.0, npm 11.13.0, Python 3, Git and `shasum`. The workflow uses GitHub-hosted Ubuntu 24.04 X64, pinned checkout/setup-node action commits and that exact Node/npm pair. GitHub updates its hosted image; the run records ImageOS/ImageVersion, OS and Python version rather than claiming an immutable image snapshot.

```sh
npm ci
npm test
npm run lint
npm run build
npm run package
python3 release/verify.py artifacts/desearch-logseq-plugin-0.1.0.zip --expected-source "$(git rev-parse HEAD)"
PYTHONDONTWRITEBYTECODE=1 RELEASE_PACKAGE_PATH="$PWD/artifacts/desearch-logseq-plugin-0.1.0.zip" python3 -m unittest discover -s release -p 'test_*.py'
actionlint .github/workflows/publish.yml
bash -n release/attach.sh
```

Local verification does not create a release or prove that a release asset exists. Build metadata must report `dirty: false`. Do not place check outputs or Python bytecode in the checkout before packaging. The verifier compares the tagged source and native runtime baseline, rejects unexpected archive/source changes and reports the candidate's actual digest.

## Approved release sequence

Complete the required exact-payload review and publication approval first. Merge the reviewed product and automation with merge commits, preserving the reviewed branch head. Do not squash or rebase into a new tag target. Confirm main contains that exact commit and its complete tree. Make the repository public and independently read back visibility. Set repository variable `LOGSEQ_RELEASE_SOURCE_SHA` to the approved full head SHA. Verify no existing `v0.1.0` tag or release before the single attempt.

The authorized actor uses their authenticated GitHub CLI session, outside Actions. Unset `GH_TOKEN`/`GITHUB_TOKEN` overrides first; never use an Actions `GITHUB_TOKEN` to create/publish the release, since it generally does not trigger another workflow. Verify the authenticated actor before proceeding. Create a lightweight tag at the exact approved commit and push that tag once. Then run from the approved checkout:

```sh
gh release create v0.1.0 --repo Desearch-ai/desearch-logseq-plugin --verify-tag --title 'Desearch for Logseq 0.1.0' --notes-file release/notes.md --latest=false
```

This creates a published stable release initially without assets. Do not pass `--draft`. The workflow listens only to `release: published`, which also handles a human publishing a previously created draft. Draft `created`/`edited` events do not start the build. Do not subscribe to both `created` and `published`: that could duplicate the build. See [release event documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#release) and [token trigger rules](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow#triggering-a-workflow-from-a-workflow).

The tagged workflow checks the approval variable, tag/checkout identity, first attempt and clean source, installs the pinned toolchain, then runs install/tests/lint/build/package and the release tests. It verifies runtime/source equivalence before any upload. `release/attach.sh` only accepts the approved published event inside CI, requires public visibility, the unchanged lightweight tag and an empty asset list, and attaches the ZIP, checksum and `release-provenance.json` without overwrite. It downloads and compares all three assets, checks the ZIP hash, appends actual head/digest/run provenance to the release notes, and reads the notes and exact asset list back. Editing notes does not start another build. No script path creates a release with the workflow token or promotes the retained native ZIP.

## Readback and submission gates

Inspect the unique `publish.yml` run for the exact tag SHA and `event=release`; require attempt 1, `status=completed`, `conclusion=success`. Record its runner image/toolchain logs. Failure, a skipped job, missing/duplicate run, ambiguous upload or partial release requires inspection and escalation to the release coordinator. Do not rerun, overwrite assets, delete the release or retag as a retry. If the actual release build fails, stop and return its run evidence to the coordinator.

Download the actual public asset, checksum and provenance using unauthenticated requests, compute SHA-256 and compare all provenance/source fields with the reviewed head, run ID and first attempt. Run `release/verify.py` on the downloaded asset from the exact reviewed checkout. The actual digest may differ from a local candidate because ZIP compression/toolchain host details can vary; the runtime/source equivalence checks must still pass. Record the actual generated digest, not the comparison archive's digest. Read back the final release notes, source/tag/workflow, package, README/image, license and all listing links publicly.

Only after this successful CI/ZIP/public-link readback, recheck the current Logseq catalog, issues and pull requests for duplicates. `release/upstream-pr.md` has the valid release-build mechanism checked; the ZIP checkbox remains unchecked until real release verification. The sole permitted final body change is checking that remaining release ZIP box after those gates. Do not submit an unchecked/incomplete body or claim a successful release before the gates. The manifest, screenshot/icon and DB-only scope remain the reviewed payload. Submit one catalog PR, then obtain independent receipt and platform update before closure.

The [official marketplace](https://github.com/logseq/marketplace#how-to-submit-your-plugin) defines `supportsDB` as database graph support and `supportsDBOnly` as support limited to database graphs. Both remain `true`: supported scope is Logseq Desktop 2.0.2 database graphs on macOS ARM64. File graphs, web and other hosts remain unverified.
