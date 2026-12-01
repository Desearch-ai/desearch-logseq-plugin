# Original Desearch code. SPDX-License-Identifier: MIT
"""Verify a fresh tagged ZIP against the accepted source and native runtime."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile
import zipfile

PRODUCT = '2316edbd5ac471b58b2b6388ff25c6f2ab26030e'
NAME = 'desearch-logseq-plugin-0.1.0.zip'
REPO = 'Desearch-ai/desearch-logseq-plugin'
DOCUMENTATION = {'README.md', 'docs/desearch-search.png', '.github/workflows/publish.yml',
                 'release/README.md', 'release/manifest.json', 'release/notes.md',
                 'release/upstream-pr.md', 'release/verify.py', 'release/baseline.json',
                 'release/test_verify.py', 'release/attach.sh'}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def git(root, *args):
    return subprocess.check_output(['git', '-C', str(root), *args])


def verify(package, root='.', expected=None):
    root = Path(root)
    head = git(root, 'rev-parse', 'HEAD').decode().strip()
    expected = expected or head
    require(head == expected, 'Unexpected checkout source')
    subprocess.run(['git', '-C', str(root), 'merge-base', '--is-ancestor', PRODUCT, head], check=True)
    changed = set(git(root, 'diff', '--name-only', PRODUCT, head).decode().splitlines())
    require(changed <= DOCUMENTATION, 'Unapproved product source change')
    require('.github/workflows/publish.yml' in changed, 'Tagged tree missing release workflow')
    baseline = json.loads((root / 'release/baseline.json').read_text())
    require(baseline['sourceCommit'] == PRODUCT, 'Wrong comparison source')
    data = Path(package).read_bytes()
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        require(len(z.namelist()) == len(set(z.namelist())), 'Duplicate ZIP members')
        require(set(z.namelist()) == set(baseline['memberHashes']), 'Unexpected ZIP members')
        require(z.testzip() is None, 'Corrupt ZIP')
        build = json.loads(z.read('BUILD-INFO.json'))
        require(build == {'sourceCommit': head, 'dirty': False, 'node': '24.16.0', 'npm': '11.13.0'}, 'Build identity mismatch')
        members = {n: hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist()}
        metadata = {'README.md', 'BUILD-INFO.json', 'corresponding-source.tar.gz'}
        for name in set(members) - metadata:
            require(members[name] == baseline['memberHashes'][name], 'Native runtime mismatch: ' + name)
        require(z.read('README.md') == git(root, 'show', head + ':README.md'), 'README source mismatch')
        with tarfile.open(fileobj=io.BytesIO(z.read('corresponding-source.tar.gz')), mode='r:gz') as tar:
            entries = [p for p in tar.getmembers() if p.isfile()]
            require(len(entries) == len({p.name for p in entries}), 'Duplicate source members')
            source = {p.name: tar.extractfile(p).read() for p in entries}
    tree = set(git(root, 'ls-tree', '-r', '--name-only', PRODUCT).decode().splitlines())
    require(set(source) == tree - {'.github/workflows/native-macos.yml'}, 'Corresponding-source file set mismatch')
    for name, content in source.items():
        require(content == git(root, 'show', head + ':' + name), 'Corresponding-source mismatch: ' + name)
        if name != 'README.md':
            require(content == git(root, 'show', PRODUCT + ':' + name), 'Product source mismatch: ' + name)
    require(source['ci/native-macos.yml'] == git(root, 'show', PRODUCT + ':.github/workflows/native-macos.yml'), 'Native workflow mirror mismatch')
    return {'package': NAME, 'sha256': hashlib.sha256(data).hexdigest(), 'sourceCommit': head,
            'nativeTestedProduct': PRODUCT, 'nativeTestedComparisonZip': baseline['comparisonZipSha256'],
            'nativeRuntimeMembersUnchanged': len(members) - len(metadata),
            'correspondingSourceFiles': len(source), 'sourceDocumentationDifferences': ['README.md'],
            'archiveDifferenceAllowlist': sorted(metadata), 'memberHashes': members}


def publication_context(event, run_attempt, head, approved):
    require(run_attempt == '1', 'Rerun refused')
    require(head == approved and len(head) == 40, 'Release source is not approved')
    require(event.get('action') == 'published' and event.get('repository', {}).get('full_name') == REPO, 'Wrong release event')
    release = event['release']
    require(release['tag_name'] == 'v0.1.0' and not release['draft'] and not release['prerelease'], 'Wrong release state')
    return release['id']


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('package')
    parser.add_argument('--repo-root', default='.')
    parser.add_argument('--expected-source')
    args = parser.parse_args()
    print(json.dumps(verify(args.package, args.repo_root, args.expected_source), indent=2))
