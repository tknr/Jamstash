#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
BASEDIR=$PWD
VENV="$BASEDIR/env"
PYTHON_VERSION="${PYTHON_VERSION:-3.11.6}"

if ! command -v uv >/dev/null 2>&1; then
    echo "uv が必要です。https://docs.astral.sh/uv/getting-started/installation/" >&2
    exit 1
fi
if [[ ! -f tools/requirements-webkit.txt ]]; then
    echo "tools/requirements-webkit.txt がありません。" >&2
    exit 1
fi

if [[ ! -e "$VENV" && ! -L "$VENV" ]]; then
    uv venv --python "$PYTHON_VERSION" "$VENV"
elif [[ ! -f "$VENV/pyvenv.cfg" || ! -x "$VENV/bin/python" ]]; then
    echo "既存の env/ は有効な仮想環境ではありません。上書きせずに終了します。" >&2
    exit 1
fi

PYTHON="$VENV/bin/python"
"$PYTHON" --version
uv pip install --python "$PYTHON" -r "$BASEDIR/tools/requirements-webkit.txt"
# Install both browser builds and their system dependencies in one operation.
"$PYTHON" -m playwright install --with-deps webkit firefox
echo "WebKit / Firefox の準備が完了しました。"
echo "DJ: ./run_dj_engine_smoke.sh --headless"
echo "Compact Menu: ./env/bin/python tools/compact-menu-smoke.py --browser webkit"
echo "Compact Menu: ./env/bin/python tools/compact-menu-smoke.py --browser firefox"
