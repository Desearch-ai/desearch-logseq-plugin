# Original Desearch code. SPDX-License-Identifier: MIT
"""Tests require RELEASE_PACKAGE_PATH pointing to a clean package of this HEAD."""
import copy
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
import zipfile
import verify


class ReleaseChecks(unittest.TestCase):
    def test_clean_package_runtime_and_source(self):
        result = verify.verify(os.environ['RELEASE_PACKAGE_PATH'])
        self.assertEqual(result['nativeRuntimeMembersUnchanged'], 28)
        self.assertEqual(result['correspondingSourceFiles'], 67)

    def changed_package(self, name, change, message):
        with zipfile.ZipFile(os.environ['RELEASE_PACKAGE_PATH']) as z:
            contents = {n: z.read(n) for n in z.namelist()}
        contents[name] = change(contents[name])
        with tempfile.TemporaryDirectory() as tmp:
            package = Path(tmp) / 'changed.zip'
            with zipfile.ZipFile(package, 'w') as z:
                for member, data in contents.items():
                    z.writestr(member, data)
            with self.assertRaisesRegex(ValueError, message):
                verify.verify(package)

    def test_runtime_mutation_rejected(self):
        self.changed_package('dist/index.js', lambda b: b + b'changed', 'Native runtime mismatch')

    def test_dirty_metadata_rejected(self):
        self.changed_package('BUILD-INFO.json', lambda b: json.dumps({**json.loads(b), 'dirty': True}).encode(), 'Build identity mismatch')

    def test_wrong_tag_source_rejected(self):
        with self.assertRaisesRegex(ValueError, 'Unexpected checkout source'):
            verify.verify(os.environ['RELEASE_PACKAGE_PATH'], expected=verify.PRODUCT)

    def test_source_archive_mutation_rejected(self):
        self.changed_package('README.md', lambda b: b + b'changed', 'README source mismatch')

    def test_only_approved_published_event_first_attempt(self):
        event = {'action': 'published', 'repository': {'full_name': verify.REPO},
                 'release': {'id': 1, 'tag_name': 'v0.1.0', 'draft': False, 'prerelease': False}}
        self.assertEqual(verify.publication_context(event, '1', 'a'*40, 'a'*40), 1)
        for key, val in [('action', 'created'), ('action', 'edited')]:
            changed = copy.deepcopy(event); changed[key] = val
            with self.assertRaises(ValueError):
                verify.publication_context(changed, '1', 'a'*40, 'a'*40)
        for key, val in [('draft', True), ('prerelease', True), ('tag_name', 'v0.2.0')]:
            changed = copy.deepcopy(event); changed['release'][key] = val
            with self.assertRaises(ValueError):
                verify.publication_context(changed, '1', 'a'*40, 'a'*40)
        for attempt, head, approved in [('2', 'a'*40, 'a'*40), ('1', 'a'*40, 'b'*40)]:
            with self.assertRaises(ValueError):
                verify.publication_context(event, attempt, head, approved)

    def test_attach_refuses_local_invocation(self):
        env = dict(os.environ); env.pop('GITHUB_EVENT_NAME', None)
        result = subprocess.run(['bash', 'release/attach.sh'], env=env, capture_output=True)
        self.assertEqual(result.returncode, 2)


if __name__ == '__main__':
    unittest.main()
