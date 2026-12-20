# DJ Mode 0.2.12-r2

0.2.12-r1を適用済みのブランチ向け。

## 変更

- Engine (next Load) の初期選択を両デッキともPCM 24 kHz (Eco)に変更。
  次点はPCM 44.1 kHz、Stream、Preload (native)。選択は次のLoad時に
  適用され、再生中のエンジンは切り替えない。
- Mix画面下段にA/B Key lock、A/B Level、Monitorを配置。
  Controlsとの切替は同じDOM要素を移動するので表示と操作値が一致する。
  PCMのKey lockは従来通りWorkletが利用でき、停止中のときに変更できる。
  未ロード時にも操作不可。Levelは既存のデッキゲインとクロスフェーダーに反映。
- Jamstash全体のbeforeunload確認を廃止。ページ移動・再読み込み・
  タブ閉鎖を妨げない。未保存の入力や現在の再生状態は警告なしで失われ得る。
  IndexedDBのBeat Grid/CUE保存処理は変更なし。

## 回帰テスト

既存の `run_dj_beatgrid_release.sh` を使用。Firefox 162.0.1、
WebKit 27.2、Microsoft Edge 159（承認されたChromium 159.0.8154.6での
代替可）を検証。PCM Eco実Load、Mix/Controls間のコントロール同一性、
Monitor表示、デッキゲイン、画面幅・高さ、離脱警告も自動確認する。

## 検証結果（2026-12-20）

基準: GitHub feature/dj-mode-0.2.12
commit 0497b6fa55ff0017b7d751bf8e5634e873af86f4。

- Node DJテスト9本、PWAビルドテスト、構文検査 PASS。
- Yarn 4.18.0依存インストール、Bower / Grunt clean build PASS。
  DJ runtime 3ファイル一致、PWA静的ファイル129個の検証 PASS。
- Playwright 1.66.1: Firefox 162.0.1 / WebKit 27.2、各distの
  Beat Grid・追加操作・PWA回帰テスト PASS。
- Playwright 1.65.3: Chromium 159.0.8154.6（Edgeの同メジャー代替）、
  dist Beat Grid・追加操作・PWA回帰テスト PASS。
- 375×667 / 375×540 / 667×375 / 667×300 / 1366×768 の配置を確認。
  Level操作時のAudioParamゲイン目標値も検査。
- WebKit PCM/Key Lock音声エンジン回帰テスト PASS。
- WebKitのPlaywright Page.close(run_before_unload=True)は空ページでも
  closeイベントが発生しないため、実アプリのユーザー操作による
  window.open / window.closeで警告なしの閉鎖を確認した。
  Firefox/ChromiumはPage.close(run_before_unload=True)を使用。

ブラウザ回帰テストでは生成WAVを使用し、PCM Ecoの実ロードと
Streamの再生時計を検査。正規Edge・r2のiOS実機・実楽曲は別途確認が必要。
