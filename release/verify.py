# Original Desearch code. SPDX-License-Identifier: MIT
"""Verify the frozen release ZIP and corresponding source without rebuilding it."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile
import zipfile

SOURCE = '2316edbd5ac471b58b2b6388ff25c6f2ab26030e'
SHA256 = 'de53b69b0655636a9cba696e85c25b9a8c5b0eefb0de65d5349e6ddba5f4d5ed'
NAME = 'desearch-logseq-plugin-0.1.0.zip'
RUN = 46559442262
ARTIFACT = 15445301342
ARTIFACT_SHA256 = 'c8506649f218fa0e2795168dea15e6f37a3b89250e3523fdde7762928c540c03'
REPO = 'Desearch-ai/desearch-logseq-plugin'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def git(root, *args):
    return subprocess.check_output(['git', '-C', str(root), *args])


def verify(package, root):
    data = Path(package).read_bytes()
    require(hashlib.sha256(data).hexdigest() == SHA256, 'Retained ZIP digest mismatch')
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        require(len(z.namelist()) == len(set(z.namelist())) == 31, 'Unexpected ZIP members')
        require(z.testzip() is None, 'Corrupt ZIP')
        build = json.loads(z.read('BUILD-INFO.json'))
        require(build == {'sourceCommit': SOURCE, 'dirty': False, 'node': '24.16.0', 'npm': '11.13.0'}, 'Build identity mismatch')
        pkg = json.loads(z.read('package.json'))
        require(pkg['name'] == 'desearch-logseq-plugin' and pkg['version'] == '0.1.0', 'Package identity mismatch')
        members = {n: hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist()}
        with tarfile.open(fileobj=io.BytesIO(z.read('corresponding-source.tar.gz')), mode='r:gz') as tar:
            source = {p.name: tar.extractfile(p).read() for p in tar.getmembers() if p.isfile()}
    tree = git(root, 'ls-tree', '-r', '--name-only', SOURCE).decode().splitlines()
    require(set(source) == set(tree) - {'.github/workflows/native-macos.yml'}, 'Corresponding-source file set mismatch')
    for name, data in source.items():
        require(data == git(root, 'show', SOURCE + ':' + name), 'Corresponding-source mismatch: ' + name)
    require(source['ci/native-macos.yml'] == git(root, 'show', SOURCE + ':.github/workflows/native-macos.yml'), 'Native workflow mirror mismatch')
    return {'package': NAME, 'sha256': SHA256, 'sourceCommit': SOURCE, 'memberHashes': members, 'correspondingSourceFiles': len(source)}


def provenance(run, artifact, outer):
    require(run['id'] == RUN and run['run_attempt'] == 1 and run['head_sha'] == SOURCE and run['conclusion'] == 'success' and run['status'] == 'completed' and run['path'] == '.github/workflows/native-macos.yml' and run['repository']['full_name'] == REPO, 'Successful build provenance mismatch')
    require(artifact['id'] == ARTIFACT and artifact['name'] == 'logseq-native-macos-verification' and not artifact['expired'] and artifact['workflow_run']['id'] == RUN and artifact['workflow_run']['head_sha'] == SOURCE and artifact['digest'] == 'sha256:' + ARTIFACT_SHA256, 'Artifact provenance mismatch')
    require(hashlib.sha256(Path(outer).read_bytes()).hexdigest() == ARTIFACT_SHA256, 'Remote artifact archive digest mismatch')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('package')
    parser.add_argument('--repo-root', default='.')
    parser.add_argument('--run')
    parser.add_argument('--artifact')
    parser.add_argument('--outer')
    args = parser.parse_args()
    if any([args.run, args.artifact, args.outer]):
        require(all([args.run, args.artifact, args.outer]), 'All provenance inputs required')
        provenance(json.loads(Path(args.run).read_text()), json.loads(Path(args.artifact).read_text()), args.outer)
    print(json.dumps(verify(args.package, args.repo_root), indent=2))
