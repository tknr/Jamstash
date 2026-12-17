#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
PYTHON="$PWD/env/bin/python"
TEST="$PWD/tools/dj-engine-smoke.py"

if [[ ! -f "$TEST" ]]; then
    echo "tools/dj-engine-smoke.py がありません。DJ Mode 0.2.5 の適用を確認してください。" >&2
    exit 1
fi
if [[ ! -x "$PYTHON" ]] || ! "$PYTHON" -c 'import playwright.sync_api' 2>/dev/null; then
    echo "先に ./install_webkit.sh を実行してください。" >&2
    exit 1
fi

# The Python test defaults to headless. Preserve the GUI default here.
if [[ ${1:-} == --headless ]]; then
    shift
else
    set -- --headed "$@"
fi
export DJ_BROWSER=webkit
exec "$PYTHON" "$TEST" "$@"
