# DJ Mode 0.2.12-r1（Beat Grid安定化・PWA修正）

## 変更点

- Gruntのcopy:distにBeat Gridを追加。buildの最後にWorker、
  Beat Grid、Key Lockの各ファイルがアプリ側と一致することを検証。
- 解析キャッシュをscanVersion 4に更新。BPMと拍位相を結び付け、
  中盤リトライ時は成功した区間だけから拍位相を求め、元の曲の時刻に戻す。
  安定した周期が確認できた場合だけ、実際のオンセットを使って
  小さなテンポ推定誤差を補正。
- 自動グリッドは解析BPMのまま保ち、タグや保存済みBPMとの差を表示する。
  Use BPMで解析値をデッキに反映し、SET 1は現在のデッキBPMで
  手動グリッドを設定する。手動グリッドは再解析でも保持する。
- OverviewはCSSピクセルで間引いた小節マーカーのみ。Mixの移動波形は
  十分な間隔がある場合に各拍を描画し、小節マーカーは強調する。
- 編集欄のモバイル操作領域を44px以上にし、表示設定・CUE・Hot Cueと
  共に保存する。古い解析データは一度だけ自動再解析する。

## PWA修正

- Gruntのfilerevで、manifestとApple touch iconが参照する
  `images/pwa-{180,192,512}.png` の名前を維持する。他の画像は従来通りハッシュ化。
- 最終distから静的ファイルのパスと内容を用いてキャッシュのバージョンを生成。
  manifest・3種類のPNG・DJランタイムの存在と画像の寸法をビルド時に検証する。
- Service Workerは配信サブディレクトリの静的ファイルだけを事前キャッシュ。
  同じスコープの旧キャッシュを削除し、他アプリのキャッシュは保持する。
  REST、音声、クエリ付きURL、Rangeリクエストはキャッシュ対象外。
- オフラインでアプリのシェルを開けるが、Airsonicの音楽やAPIへのアクセスは
  オンライン接続を必要とする。

## 解析の制約

一定BPMの曲が対象。自動グリッドの `1?` は暫定的な小節先頭であり、
音楽的なダウンビートを保証しない。SET 1で修正する。
テンポ変動、スウィング、複雑なブレイクビーツ、実楽曲での精度は
合成音源のテストだけでは保証できない。

## リリース前テスト

Python Playwright 1.66.1（Firefox 162.0.1、WebKit 27.2）を使用。
Microsoft Edge 159.0.4402.72 の正規ブラウザを使用する場合は、
インストール済みのブラウザを `channel="msedge"` で起動する。別パスの場合は
`DJ_EDGE_PATH=/path/to/msedge` を指定。バージョンにズレがあれば失敗する。
ユーザー承認済みの代替として、同じChromiumメジャーバージョンの
Chromium 159.0.8154.6（Playwright 1.65.3）を利用できる。
Edge固有の機能・ポリシーやUIはこの代替テストの対象外。

Ubuntuでは以下のコマンドだけで、Firefox / WebKit / Chromium 159 の
インストールと回帰テストができる（ChromiumはEdgeの承認済み代替）。

```bash
./install_webkit.sh
./run_dj_beatgrid_release.sh
./run_dj_engine_smoke.sh --headless
```

インストーラーは `env/` にPlaywright 1.66.1、`env-chromium159/` に
Playwright 1.65.3を用意し、ブラウザと依存ライブラリもインストールする。
既存の有効な仮想環境は再利用する。
リリーステストはFirefox、WebKit、ChromiumでBeat Grid/PWAを検証し、
engine smokeはWebKit、Chromiumで音声エンジンを検証する。
engine smokeの `--headless` を省くとWebKitのみ従来通りGUIで起動し、
Chromiumは常にheadless shellを使用する。

正規Edgeを別途インストールして使用する場合に限り、
`DJ_EDGE_BROWSER=msedge` を指定する。別の仮想環境やブラウザ実行ファイルを
使う場合も、従来の `DJ_PYTHON`、`DJ_CHROMIUM_PYTHON`、
`DJ_EDGE_PATH`、`DJ_CHROMIUM_PATH` による上書きを利用できる。
いずれの場合も実ブラウザのバージョンを照合する。

ローカルHTTPS・サブディレクトリ配信・生成WAVを使用して、
Gruntのdist上のAngularアプリを開き、実Workerによる解析（古いキャッシュの
移行を含む）、タグBPMとの不一致、グリッドの描画・編集・再解析、
IndexedDB復元、CUE/Hot Cueの保持、画面サイズと再生を確認する。
`--source` はAngular簡易アダプター上の事前テストであり、リリース合格の
代替ではない。PWAチェックではHTTPループバックの安全なコンテキストで、
Service Workerを実際に登録・起動し、アイコンのHTTP 200とデコード寸法、
キャッシュの更新、オフラインでのアプリ起動、API・音声・クエリ・Rangeの
対象外処理を確認する。iPhone実機のSafari検証も別途必要。

## 開発環境での検証結果（2026-12-20）

ベース: GitHub `feature/dj-mode-0.2.11` commit
`92500b7b10e224ecaa15ce7885b6ecc6a2a61131` と既配布の0.2.12 ZIP。
HTMLアンカーの既知の誤記を訂正して適用し、ユーザーの0.2.12を再現。

- Node v24.24.0: DJユニットテスト9本 PASS、JavaScript構文検査 PASS。
- Yarn 4.18.0 / Bower / Grunt: clean build PASS、runtimeファイル3本のバイト一致 PASS。
- Playwright 1.66.1: Firefox 162.0.1、WebKit 27.2 のsourceおよびdist
  Beat Grid回帰テスト PASS。WebKitはタッチ・DPR2の375×667 /
  667×375も確認。生成WAVを使用。
- WebKitの既存engine smoke PASS（PCM、Key Lock、シーク、2デッキ）。
- Firefoxの既存engine smoke: AudioContext.resumeが停止しタイムアウト。
  0.2.11の未変更ブランチでも同じ箇所・同じ診断で再現した。原因の確定は未実施。
- Microsoft Edge 159.0.4402.72は実行環境の制約で起動できなかったため、
  承認済み代替のChromium 159.0.8154.6（Playwright 1.65.3、Chrome for
  Testing配布のheadless shell）を使用。dist Beat Grid回帰テスト PASS。
- PWAビルドのNodeテスト PASS。Firefox、WebKit、Chromiumの各ブラウザの
  dist PWAテスト PASS（画像3種類のHTTP 200・寸法、129個の静的資産の
  キャッシュ、旧キャッシュ削除、オフライン起動、対象外リクエストの排除）。

今回のBeat Grid/PWAリリース条件の対象ブラウザは上記の3エンジン。
正規Edge、iOS Safari 27.3実機、Airsonic上の実楽曲、OSのホーム画面への
PWAインストールは今回未検証。
