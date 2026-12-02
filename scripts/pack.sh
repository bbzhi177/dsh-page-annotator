#!/usr/bin/env bash
# Build the distributable tarball and zip next to this directory.
set -euo pipefail
cd "$(dirname "$0")/.."
name="$(node -p "require('./package.json').name")"
version="$(node -p "require('./package.json').version")"
rm -f "../${name}-${version}.tgz" "../${name}-${version}.zip"
npm pack --pack-destination ..
python3 - "$name" "$version" <<'PY'
import os, sys, zipfile
name, version = sys.argv[1], sys.argv[2]
root = os.path.dirname(os.path.dirname(os.path.abspath('.')))
out = os.path.join(root, f'{name}-{version}.zip')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for base, dirs, files in os.walk('.'):
        dirs[:] = [d for d in dirs if d not in ('.git', 'node_modules', '.github', 'scripts')]
        for f in files:
            if f.endswith(('.tgz', '.zip')): continue
            full = os.path.join(base, f)
            z.write(full, os.path.join(name, os.path.relpath(full, '.')))
print('zip:', out)
PY
