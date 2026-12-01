#!/bin/sh
# Start the target component at the pinned version, from the upstream package
# index. Do not build from source -- reproduce the shipped package.
set -eu

: "${TARGET_PKG:?set TARGET_PKG}"
: "${TARGET_VERSION:?set TARGET_VERSION}"

python3 -m venv /work/venv
. /work/venv/bin/activate
pip install --no-cache-dir "${TARGET_PKG}==${TARGET_VERSION}"

echo "installed ${TARGET_PKG}==${TARGET_VERSION}" >&2
exec /work/venv/bin/<target entrypoint>
