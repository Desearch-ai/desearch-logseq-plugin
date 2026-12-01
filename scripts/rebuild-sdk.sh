#!/bin/sh
# Original Desearch code: Copyright (c) 2026 Desearch AI. SPDX-License-Identifier: MIT
set -eu
sdk_build_dir=$(mktemp -d)
tar -xzf third-party/source/logseq-libs-dad8e9c.tar.gz -C "$sdk_build_dir"
cp third-party/sdk-rebuild/package.json third-party/sdk-rebuild/pnpm-lock.yaml "$sdk_build_dir/libs/"
npx --yes pnpm@10.33.0 --dir "$sdk_build_dir/libs" install --ignore-workspace --frozen-lockfile --ignore-scripts
npx --yes pnpm@10.33.0 --dir "$sdk_build_dir/libs" build:user
printf 'Reconstructed SDK: %s\n' "$sdk_build_dir/libs/dist/lsplugin.user.js"
sdk_expected_sha=5cecff1448f4b13ac8fe305a795c298b425df7813be02a956d80cc71714ac8dd
sdk_actual_sha=$(shasum -a 256 "$sdk_build_dir/libs/dist/lsplugin.user.js" | cut -d ' ' -f 1)
[ "$sdk_actual_sha" = "$sdk_expected_sha" ] || { echo 'SDK hash mismatch' >&2; exit 1; }
printf 'Verified published SDK SHA-256: %s\n' "$sdk_actual_sha"
