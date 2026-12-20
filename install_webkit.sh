#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
BASEDIR=$PWD
PYTHON_VERSION="${PYTHON_VERSION:-3.11.6}"

if ! command -v uv >/dev/null 2>&1; then
    echo "uv が必要です。https://docs.astral.sh/uv/getting-started/installation/" >&2
    exit 1
fi
# The Playwright versions intentionally differ: 1.66.1 supplies Firefox
# 162.0.1 / WebKit 27.2, while 1.65.3 supplies Chromium 159.0.8154.6.
check_venv() {
    local venv=$1 requirements=$2
    if [[ ! -f "$requirements" ]]; then
        echo "$requirements がありません。" >&2
        exit 1
    fi
    if [[ -e "$venv" || -L "$venv" ]]; then
        if [[ ! -f "$venv/pyvenv.cfg" || ! -x "$venv/bin/python" ]]; then
            echo "既存の $venv は有効な仮想環境ではありません。上書きせずに終了します。" >&2
            exit 1
        fi
    fi
}

setup_venv() {
    local venv=$1 requirements=$2
    if [[ ! -e "$venv" ]]; then
        uv venv --python "$PYTHON_VERSION" "$venv"
    fi
    "$venv/bin/python" --version
    uv pip install --python "$venv/bin/python" -r "$requirements"
}

VENV="$BASEDIR/env"
CHROMIUM_VENV="$BASEDIR/env-chromium159"
REQUIREMENTS="$BASEDIR/tools/requirements-webkit.txt"
CHROMIUM_REQUIREMENTS="$BASEDIR/tools/requirements-chromium.txt"
check_venv "$VENV" "$REQUIREMENTS"
check_venv "$CHROMIUM_VENV" "$CHROMIUM_REQUIREMENTS"
setup_venv "$VENV" "$REQUIREMENTS"
setup_venv "$CHROMIUM_VENV" "$CHROMIUM_REQUIREMENTS"

PYTHON="$VENV/bin/python"
CHROMIUM_PYTHON="$CHROMIUM_VENV/bin/python"
"$PYTHON" -m playwright install --with-deps webkit firefox
"$CHROMIUM_PYTHON" -m playwright install --with-deps --only-shell chromium
echo "WebKit / Firefox / Chromium 159 (Edge 代替) の準備が完了しました。"
echo "DJ: ./run_dj_engine_smoke.sh --headless"
echo "Release: ./run_dj_beatgrid_release.sh"
echo "Compact Menu: ./env/bin/python tools/compact-menu-smoke.py --browser webkit"
echo "Compact Menu: ./env/bin/python tools/compact-menu-smoke.py --browser firefox"
