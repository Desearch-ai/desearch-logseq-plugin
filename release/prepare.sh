#!/usr/bin/env bash
# Original Desearch code. SPDX-License-Identifier: MIT
# Default is read-only preparation. Publication requires two explicit gates.
set -euo pipefail
mode="${1:---verify}"
[[ "$mode" == --verify || "$mode" == --publish ]] || exit 2
repo=Desearch-ai/desearch-logseq-plugin
source_sha=2316edbd5ac471b58b2b6388ff25c6f2ab26030e
zip_sha=de53b69b0655636a9cba696e85c25b9a8c5b0eefb0de65d5349e6ddba5f4d5ed
name=desearch-logseq-plugin-0.1.0.zip
root="$(git rev-parse --show-toplevel)"
cd "$root"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
if [[ "$mode" == --publish ]]; then
  [[ "${LOGSEQ_RELEASE_APPROVED:-}" == "$source_sha:$zip_sha" ]] || exit 3
  [[ "$(gh api "repos/$repo" --jq .private)" == false ]] || exit 3
  [[ "$(gh api "repos/$repo/git/ref/tags/v0.1.0" --jq .object.sha)" == "$source_sha" ]] || exit 3
  # Refuse existing releases; a partial/uncertain attempt requires human inspection.
  gh api --paginate "repos/$repo/releases" --jq '.[].tag_name' > "$work/tags"
  if grep -Fxq v0.1.0 "$work/tags"; then
    rm "$work/tags"
    exit 4
  fi
  rm "$work/tags"
fi
gh api "repos/$repo/actions/runs/46559442262" > "$work/run.json"
gh api "repos/$repo/actions/artifacts/15445301342" > "$work/artifact.json"
gh api "repos/$repo/actions/artifacts/15445301342/zip" > "$work/retained.zip"
# Verify the archive digest BEFORE extracting the sole approved member.
printf '%s  %s\n' c8506649f218fa0e2795168dea15e6f37a3b89250e3523fdde7762928c540c03 "$work/retained.zip" | shasum -a 256 --check
unzip -p "$work/retained.zip" "artifacts/$name" > "$work/$name"
python3 release/verify.py "$work/$name" --repo-root "$root" --run "$work/run.json" --artifact "$work/artifact.json" --outer "$work/retained.zip"
if [[ "$mode" == --publish ]]; then
  gh release create v0.1.0 "$work/$name" --repo "$repo" --verify-tag --draft --title 'Desearch for Logseq 0.1.0' --notes-file release/notes.md
  gh release download v0.1.0 --repo "$repo" --pattern "$name" --dir "$work/readback"
  printf '%s  %s\n' "$zip_sha" "$work/readback/$name" | shasum -a 256 --check
  gh release edit v0.1.0 --repo "$repo" --draft=false --latest
fi
