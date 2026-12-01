# Original Desearch code. SPDX-License-Identifier: MIT
"""RETAINED_PACKAGE_PATH=/path/to/retained.zip python3 -m unittest discover -s release -p 'test_*.py'"""
import copy
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
import verify


class ReleaseChecks(unittest.TestCase):
    def test_exact_retained_binary_and_source(self):
        result = verify.verify(os.environ['RETAINED_PACKAGE_PATH'], '.')
        self.assertEqual(result['correspondingSourceFiles'], 67)
        self.assertEqual(len(result['memberHashes']), 31)

    def test_reject_changed_binary(self):
        with tempfile.TemporaryDirectory() as tmp:
            package = Path(tmp) / 'changed.zip'
            package.write_bytes(Path(os.environ['RETAINED_PACKAGE_PATH']).read_bytes() + b'changed')
            with self.assertRaisesRegex(ValueError, 'ZIP digest mismatch'):
                verify.verify(package, '.')

    def test_reject_failed_or_drifted_build_before_archive_read(self):
        run = {'id': verify.RUN, 'run_attempt': 1, 'head_sha': verify.SOURCE, 'conclusion': 'success', 'status': 'completed', 'path': '.github/workflows/native-macos.yml', 'repository': {'full_name': verify.REPO}}
        for key, value in [('conclusion', 'failure'), ('head_sha', '0' * 40), ('run_attempt', 2), ('id', 1)]:
            changed = copy.deepcopy(run)
            changed[key] = value
            with self.assertRaisesRegex(ValueError, 'build provenance mismatch'):
                verify.provenance(changed, {}, '/does-not-exist')

    def test_publish_refuses_without_gate_before_network(self):
        env = dict(os.environ)
        env.pop('LOGSEQ_RELEASE_APPROVED', None)
        result = subprocess.run(['bash', 'release/prepare.sh', '--publish'], env=env, capture_output=True)
        self.assertEqual(result.returncode, 3)
        self.assertEqual(result.stdout, b'')

    def test_reject_unknown_mode(self):
        result = subprocess.run(['bash', 'release/prepare.sh', '--retry'], capture_output=True)
        self.assertEqual(result.returncode, 2)


if __name__ == '__main__':
    unittest.main()
