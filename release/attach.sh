#!/usr/bin/env bash
# Original Desearch code. SPDX-License-Identifier: MIT
# CI only: release creation/publication is performed by the authorized human actor.
set -euo pipefail
[[ $# == 0 && "${GITHUB_EVENT_NAME:-}" == release ]] || exit 2
root="$(git rev-parse --show-toplevel)"
cd "$root"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
export PYTHONDONTWRITEBYTECODE=1
repo=Desearch-ai/desearch-logseq-plugin
name=desearch-logseq-plugin-0.1.0.zip
release_id="$(python3 - <<'PY'
import json, os, sys
sys.path.insert(0, 'release')
from verify import publication_context
with open(os.environ['GITHUB_EVENT_PATH']) as f:
    event = json.load(f)
print(publication_context(event, os.environ['GITHUB_RUN_ATTEMPT'], os.environ['GITHUB_SHA'], os.environ['LOGSEQ_RELEASE_SOURCE_SHA']))
PY
)"
test "$(git rev-parse HEAD)" = "$GITHUB_SHA"
test -z "$(git status --porcelain)"
test "$(gh api "repos/$repo" --jq .private)" = false
test "$(gh api "repos/$repo/git/ref/tags/v0.1.0" --jq .object.sha)" = "$GITHUB_SHA"
gh api "repos/$repo/releases/$release_id" > "$work/release.json"
python3 - "$work/release.json" "$release_id" <<'PY'
import json, sys
r = json.load(open(sys.argv[1]))
assert str(r['id']) == sys.argv[2] and r['tag_name'] == 'v0.1.0'
assert not r['draft'] and not r['prerelease'] and not r['assets'], 'Existing assets: inspect, do not overwrite'
PY
python3 release/verify.py "artifacts/$name" --expected-source "$GITHUB_SHA" > "$work/verification.json"
(cd artifacts && shasum -a 256 --check "$name.sha256")
# Generate immutable package/checksum plus actual source/digest provenance.
python3 - "$work" <<'PY'
import json, os, pathlib, sys
w = pathlib.Path(sys.argv[1]); v = json.loads((w/'verification.json').read_text())
(w/'release-provenance.json').write_text(json.dumps({**v, 'runId': os.environ['GITHUB_RUN_ID'], 'runAttempt': 1, 'workflow': '.github/workflows/publish.yml'}, indent=2)+'\n')
notes = pathlib.Path('release/notes.md').read_text()
notes += '\nBuilt source commit: `' + v['sourceCommit'] + '`.\nZIP SHA256: `' + v['sha256'] + '`.\n'
notes += '\nBuild run: https://github.com/' + os.environ['GITHUB_REPOSITORY'] + '/actions/runs/' + os.environ['GITHUB_RUN_ID'] + '\n'
(w/'notes.md').write_text(notes)
PY
gh release upload v0.1.0 "artifacts/$name" "artifacts/$name.sha256" "$work/release-provenance.json" --repo "$repo"
gh release download v0.1.0 --repo "$repo" --pattern "$name" --pattern "$name.sha256" --pattern release-provenance.json --dir "$work/readback"
cmp "artifacts/$name" "$work/readback/$name"
cmp "artifacts/$name.sha256" "$work/readback/$name.sha256"
cmp "$work/release-provenance.json" "$work/readback/release-provenance.json"
(cd "$work/readback" && shasum -a 256 --check "$name.sha256")
gh release edit v0.1.0 --repo "$repo" --notes-file "$work/notes.md"
gh api "repos/$repo/releases/$release_id" > "$work/readback-release.json"
python3 - "$work" <<'PY'
import json, pathlib, sys
w = pathlib.Path(sys.argv[1])
r = json.loads((w/'readback-release.json').read_text())
assert r['body'] == (w/'notes.md').read_text(), 'Release notes readback mismatch'
assert not r['draft'] and not r['prerelease'] and r['tag_name'] == 'v0.1.0'
assert sorted(a['name'] for a in r['assets']) == sorted(['desearch-logseq-plugin-0.1.0.zip', 'desearch-logseq-plugin-0.1.0.zip.sha256', 'release-provenance.json'])
PY
# Editing notes does not subscribe to another release build (published only).
