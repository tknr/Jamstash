#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
PYTHON="${DJ_PYTHON:-$PWD/env/bin/python}"
CHROMIUM_PYTHON="${DJ_CHROMIUM_PYTHON:-$PWD/env-chromium159/bin/python}"
EDGE_BROWSER="${DJ_EDGE_BROWSER:-chromium}"
TEST="$PWD/tools/dj-engine-smoke.py"

if [[ ! -f "$TEST" ]]; then
    echo "tools/dj-engine-smoke.py がありません。" >&2
    exit 1
fi
if [[ ! -x "$PYTHON" ]] || ! "$PYTHON" -c 'import playwright.sync_api' 2>/dev/null; then
    echo "先に ./install_webkit.sh を実行してください。" >&2
    exit 1
fi
case "$EDGE_BROWSER" in
    chromium)
        if [[ ! -x "$CHROMIUM_PYTHON" ]] || ! "$CHROMIUM_PYTHON" -c 'import playwright.sync_api' 2>/dev/null; then
            echo "先に ./install_webkit.sh を実行してください (Chromium 159)。" >&2
            exit 1
        fi
        edge_py="$CHROMIUM_PYTHON"
        edge_args=(--browser chromium)
        if [[ -n "${DJ_CHROMIUM_PATH:-}" ]]; then
            edge_args+=(--chromium-path "$DJ_CHROMIUM_PATH")
        fi
        ;;
    msedge)
        edge_py="$PYTHON"
        edge_args=(--browser msedge)
        if [[ -n "${DJ_EDGE_PATH:-}" ]]; then
            edge_args+=(--edge-path "$DJ_EDGE_PATH")
        fi
        ;;
    *) echo 'DJ_EDGE_BROWSER must be msedge or chromium' >&2; exit 1 ;;
esac

# Preserve the WebKit GUI default. The Chromium Headless Shell is headless-only.
webkit_args=(--browser webkit --headed)
if [[ ${1:-} == --headless ]]; then
    webkit_args=(--browser webkit)
    shift
elif [[ ${1:-} == --headed ]]; then
    shift
fi
"$PYTHON" "$TEST" "${webkit_args[@]}" "$@"
"$edge_py" "$TEST" "${edge_args[@]}" "$@"
echo "DJ engine smoke gate PASS (WebKit and $EDGE_BROWSER)"
