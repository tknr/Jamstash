# Jamstash AI Context

継続開発に必要な比較的安定した環境・構成・ユーザー要件を記録する。
版固有の状況は [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md)、
開発ルールは [../AGENTS.md](../AGENTS.md) を参照する。

## プロジェクト・実行環境

| 項目 | 内容 |
| --- | --- |
| リポジトリ | https://github.com/tknr/Jamstash |
| 用途 | Airsonic / Subsonic 対応の Web 音楽プレーヤー、レスポンシブ DJ Mode |
| 開発 OS | Ubuntu Desktop 24.04 LTS 系（ユーザー実績 24.04.5 LTS） |
| 作業例 | `~/src/git/Jamstash/` |
| 配置 | nginx / HTTPS、通常 `/app/jamstash/` 配下、Airsonic は LAN 内サーバー |
| 対象端末 | PC Firefox / Microsoft Edge、iPhone SE（第3世代）iOS 27.3 Safari |
| DJハードウェア | Vestax Spin 2 は将来対応候補（現時点で Jamstash MIDI 対応済みではない） |

HTTPS / Secure Context で AudioWorklet、Web Worker、PWA 等を検証する。
Jukebox Mode は無効にし、ブラウザ側で音声を再生する。
実際のホスト、ログイン情報、音源はユーザー環境で管理し、文書やコードに固定しない。

## 技術構成

- Jamstash 本体: AngularJS 1.4 系、jQuery、JavaScript / CSS / HTML。
  DJ Mode のリアルタイム操作は Angular の digest から分離した実装を維持する。
- Node.js、Yarn、Bower、Grunt（usemin/filerev 等）で `app/` から `dist/` を生成。
  依存・バージョンの正本は `package.json`、`bower.json`、`yarn.lock`。
- Web Audio API、HTMLMediaElement、AudioBufferSourceNode、AudioWorklet による 2 Deck 音声処理。
- Worker による BPM / Beat Grid / 波形解析、IndexedDB による曲別メタデータ保存。
- PWA: Service Worker と静的シェルのキャッシュ。音源、API、認証付き URL は静的キャッシュ対象外。
- Font Awesome Free 6.7.2 の必要な SVG のみをインラインで利用し、外部 CDN・Webfont・
  Font Awesome JS ランタイムには依存しない。配布時にライセンス文書も含める。

### 主なファイル

| パス | 役割 |
| --- | --- |
| `app/player/dj.js` | DJ UI、2 Deck、音声エンジン、操作、描画、保存 |
| `app/player/dj.css` | Mix / Controls、モバイル・デスクトップの表示 |
| `app/player/dj-analysis.js`, `dj-worker.js` | 解析処理、Worker による解析 |
| `app/player/dj-beatgrid.js` | Beat Grid、Quantize、Beat Jump、Loop の計算 |
| `app/player/dj-keylock.js` | AudioWorklet の Key Lock 処理 |
| `app/index.html` | アプリと DJ Mode の読み込み |
| `app/FONT-AWESOME-LICENSE.txt` | SVG のライセンス |
| `app/sw.js`, `app/manifest.webmanifest`, `tools/pwa-build.js` | PWA、静的資産ビルド |
| `Gruntfile.js`, `build.sh` | ビルドと実行時資産配置 |
| `tools/dj-*-test.js`, `tools/dj-beatgrid-smoke.py`, `tools/dj-engine-smoke.py` | DJ 単体・実ブラウザ・音声回帰 |
| `tools/pwa-build-test.js`, `tools/pwa-smoke.py` | PWA 回帰 |
| `install_webkit.sh`, `run_dj_beatgrid_release.sh`, `run_dj_engine_smoke.sh` | 環境導入・リリースゲート |

共通ディレクトリ内の省略したファイル名も `app/player/` 配下である。

## ブラウザテスト環境

| 対象 | 固定バージョン | Playwright / 仮想環境 |
| --- | --- | --- |
| Firefox | 162.0.1 | 1.66.1 / `env/` |
| WebKit | 27.2 | 1.66.1 / `env/` |
| Microsoft Edge | 159.0.4402.72 | Edge 本体（利用可能時） |
| Chromium（Edge 代替） | 159.0.8154.6 | 1.65.3 / `env-chromium159/` |

`install_webkit.sh` は uv を利用し、既定 Python 3.11.6 で両方の仮想環境とブラウザを準備する。
固定バージョンは `tools/requirements-*.txt` と `tools/browser_targets.py` に従う。
ブラウザの更新は意図して行う。Edge 代替結果は Edge 本体の実測と区別する。
WebKit は iOS Safari 実機そのものではない。

## 継続するユーザー要件

- デスクトップと iPhone SE3 の縦・横画面で使用できるレスポンシブ UI。
  Mix に不要な縦スクロールや波形とボタンの重なりを生じさせない。
- 2 Deck 同時再生とクロスフェーダー、各 Deck の Pitch / Bend / Key Lock / Level。
- Engine (next Load) の先頭・既定値は PCM 24 kHz (Eco)。
  Engine の変更は次の Load 時に適用し、再生中は意図せず切り替えない。
- Mix と Controls は同じ操作部品と状態を共有する。Mix でも Monitor、Key Lock、Level を操作できる。
  ここで Monitor はパフォーマンス診断であり、独立ヘッドホン出力ではない。
- 省スペースの SVG アイコン、必要な DJ 固有ラベル（Q / CUE / SYNC / IN / OUT 等）、
  アクセシブルな操作名、タッチ・マウス・キーボード操作を維持する。
- Beat Grid・CUE・Hot Cue の永続データを保護し、曲・オリジン・ユーザー間の分離を維持する。
- 既存の通常プレーヤー、PWA、プレイリストの M3U8 Export を破壊しない。
- ページ移動・再読み込み・タブ終了で不要な beforeunload 確認ダイアログを出さない。
- Firefox / WebKit / Edge（または了承済み Chromium 代替）の実ブラウザテストをリリース必須条件とする。
