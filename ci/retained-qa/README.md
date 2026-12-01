# Independent retained-artifact QA

This CI-only branch leaves the product checkout and candidate unchanged. It does
not build or package the plugin. The existing workflow registration is invoked
on `oto/logseq-retained-qa` only after both reviewers confirm the final wrapper.

## Bindings

- The workflow checkout is the actual `GITHUB_SHA`, separately pinned by repository
  variable `LOGSEQ_NATIVE_QA_WRAPPER_SHA` and checked against its actual Git HEAD.
- The nested `product` checkout is exactly
  `2316edbd5ac471b58b2b6388ff25c6f2ab26030e`, matching
  `LOGSEQ_NATIVE_SOURCE_SHA`, corresponding source, and candidate BUILD-INFO.
- Original artifact `15445301342` comes from run `46559442262`. The Actions token
  receives read-only artifact access during ingestion only. Metadata, outer digest,
  inner ZIP digest, all 31 members and all 67 corresponding-source files must match
  before the candidate is written. The source archive contains 67 of the 68 tracked
  files; the exact excluded file is `.github/workflows/native-macos.yml`, matching
  the pinned archive builder. Existing candidates are never replaced.
- `candidate.json` records the exact transport, product and original caller/guard
  hashes. The original files remain unchanged. `run.js` generates a temporary caller
  with exactly one import substitution to the reviewed `qa-host.js`; its complete
  hash is pinned too. Every native assertion and the original test body are intact.
- `qa-host.js` retains the original private-host identity, approval, architecture,
  image and OS predicates. It separately verifies the real workflow and product
  revisions, manual event, branch and first attempt. It does not rewrite CI pins.
  The old single-commit relationship is deliberately replaced by these explicit
  two-commit bindings; this is the CI-only guard adaptation requiring review.
- Successful output adds `retained-ingestion.json` and `qa-bindings.json` to the
  original native assertions, scan, screenshot, manifest and unchanged candidate.

## Read-only checks before activation

From this wrapper checkout, with the pinned Node available:

```sh
node --test ci/retained-qa/qa-wrapper.test.js
actionlint .github/workflows/native-macos.yml
python3 -m py_compile ci/retained-qa/ingest.py
```

For an already downloaded original artifact and a clean, exact product checkout
that has no `artifacts/desearch-logseq-plugin-0.1.0.zip` yet:

```sh
python3 ci/retained-qa/ingest.py OUTER.zip METADATA.json PRODUCT_CHECKOUT
```

These checks never launch Logseq. A passing wrapper check is not native QA.
Only the approved isolated macOS runner may launch the native test, after Iza
and Mariam confirm exact final hashes. Mariam owns the independent attempt and
its assessment. Keep approval absent until that confirmation, remove it after
the attempt, and stop on any drift or failure. No retry is allocated.

Persistence coverage remains plugin reload; full application restart is not
covered. Local storage is plaintext, and logical clear is not secure erasure.
