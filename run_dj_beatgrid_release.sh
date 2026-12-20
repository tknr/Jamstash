#!/usr/bin/env bash
# Release gate: exact Firefox/WebKit + branded Edge or explicitly approved Chromium 159 proxy.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
PYTHON="${DJ_PYTHON:-$PWD/env/bin/python}"
EDGE_BROWSER="${DJ_EDGE_BROWSER:-msedge}"
if [[ ! -x "$PYTHON" ]]; then
  echo "Run ./install_webkit.sh first; install Edge stable separately." >&2
  exit 1
fi
case "$EDGE_BROWSER" in
  msedge) ;;
  chromium)
    : "${DJ_CHROMIUM_PYTHON:?Set DJ_CHROMIUM_PYTHON to the Playwright 1.65.3 Python environment}"
    [[ -x "$DJ_CHROMIUM_PYTHON" ]] || exit 1
    echo "Edge proxy selected: Chromium 159.0.8154.6 (not branded Edge)"
    ;;
  *) echo 'DJ_EDGE_BROWSER must be msedge or chromium' >&2; exit 1 ;;
esac
for test in tools/dj-*-test.js tools/pwa-build-test.js; do node "$test"; done
for file in app/player/dj*.js app/sw.js tools/pwa-build.js Gruntfile.js; do node --check "$file"; done
# Never validate a previously built dist.
yarn install
yarn dist
./node_modules/.bin/grunt verifyDjAssets buildPwaShell
for browser in firefox webkit "$EDGE_BROWSER"; do
  py="$PYTHON"
  args=(--browser "$browser")
  if [[ "$browser" == msedge && -n "${DJ_EDGE_PATH:-}" ]]; then
    args+=(--edge-path "$DJ_EDGE_PATH")
  elif [[ "$browser" == chromium ]]; then
    py="$DJ_CHROMIUM_PYTHON"
    if [[ -n "${DJ_CHROMIUM_PATH:-}" ]]; then
      args+=(--chromium-path "$DJ_CHROMIUM_PATH")
    fi
  fi
  "$py" tools/dj-beatgrid-smoke.py "${args[@]}"
  "$py" tools/pwa-smoke.py "${args[@]}"
done
echo "DJ Beat Grid and PWA release gate PASS (Edge target tested with $EDGE_BROWSER)"
