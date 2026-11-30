# Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
from pathlib import Path
import gzip
import io
import json
import sys
import tarfile
import zipfile

name, commit, dirty = sys.argv[1:]
root = Path.cwd()
names = ['README.md', 'package.json', 'package-lock.json', 'index.html', 'style.css',
         'icon.svg', 'LICENSE', 'LICENSE-original-code', 'THIRD-PARTY.md',
         '.gitignore', '.prettierignore']
source = [root / n for n in names]
for directory in ['plugin', 'scripts', 'test', 'third-party', 'ci']:
    source.extend(p for p in (root / directory).rglob('*') if p.is_file())
buffer = io.BytesIO()
with gzip.GzipFile(fileobj=buffer, mode='wb', mtime=0, filename='') as gz:
    with tarfile.open(fileobj=gz, mode='w') as tar:
        for p in sorted(source):
            info = tar.gettarinfo(str(p), arcname=str(p.relative_to(root)))
            info.uid = info.gid = 0
            info.uname = info.gname = ''
            info.mtime = 0
            info.mode = 0o644
            with p.open('rb') as f:
                tar.addfile(info, f)
runtime = [root / n for n in names if not n.startswith('.')]
runtime.append(root / 'dist/index.js')
runtime.extend(p for p in (root / 'third-party/licenses').rglob('*') if p.is_file())
runtime.append(root / 'third-party/components.json')
with zipfile.ZipFile(root / 'artifacts' / name, 'w', zipfile.ZIP_DEFLATED) as z:
    def put(filename, data):
        info = zipfile.ZipInfo(filename, (2000, 1, 1, 0, 0, 0))
        info.external_attr = 0o644 << 16
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, data)
    for p in sorted(runtime):
        put(str(p.relative_to(root)), p.read_bytes())
    put('corresponding-source.tar.gz', buffer.getvalue())
    put('BUILD-INFO.json', json.dumps({'sourceCommit': commit, 'dirty': dirty == 'true',
                                      'node': '24.16.0', 'npm': '11.13.0'}, indent=2).encode())
