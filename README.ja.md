# Jamstash responsive-cross-browser 開発プレビュー

元のソース: tknr/Jamstash、添付 ZIP の commit `78a2b22dd9cfa30f9581b2107b8457cd89847ae5`（package.json 4.7.4）。
既存 AngularJS / jQuery および GPL-2.0 ライセンスを維持した改修版です。実機確認前の開発プレビューとして扱ってください。

## すぐに起動する

`dist/` は添付 ZIP に入っていた vendor バンドルを利用して再構築した実行用フォルダーです。Node.js、npm、Bower のインストールは不要です。

```bash
cd Jamstash-responsive-cross-browser
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

PC の Firefox から `http://127.0.0.1:8080/` を開きます。Settings で Airsonic のサーバー URL、ユーザー名、パスワードを設定します。同一オリジン、または CORS 対応の HTTPS サーバーでは Protocol に `json` を選ぶことを推奨します。既存の JSONP モードも残していますが、信頼できるサーバーに限って利用してください。

> ローカル試験用 HTTP サーバーをインターネットに公開しないでください。iPhone での実運用は HTTPS の Web サーバー（Nginx 等）または GitHub Pages を利用してください。

GitHub Pages の場合は `dist/` を既存公開パスに配置します。Jamstash が HTTPS の場合、Airsonic も HTTPS である必要があります。API 用 CORS、音源の Content-Type、Range リクエストをサーバー側で確認してください。自己署名証明書には別途信頼設定が必要です。既存の認証・ローカル保存方式（Subsonic の u/p パラメーター、enc: は暗号化ではない）を引き継いでいます。TLS は必須と考えてください。

## 変更点

- 共通レスポンシブ UI: CSS Grid/Flexbox、320px からの表示、動的ビューポート、セーフエリア。1200px 以上は開いたキューを右ペインに、768〜1199px はキューを重ねて表示、767px 以下は Browse でライブラリを全幅表示する設計です。
- マウス・ダブルクリックとキーボード操作を残しつつ、キューの再生ボタン、タッチ／狭幅向け上下移動ボタンを追加。プレイリストの上下移動後は従来同様 Save でサーバーへ保存します。
- jPlayer による再生処理を単一 HTMLAudioElement へ変更。再生・一時停止、シーク、音量（対応ブラウザー）、リピート、キュー、自動曲送り、30% scrobble、任意の再生位置保存、Media Session API、Audio Session API の条件付き利用を実装。サーバーの音声デコード失敗時は Subsonic ストリームのみ一度 MP3 形式を要求します。Flash 設定は UI から削除しました。旧 vendor バンドルには未使用の jPlayer が残っています。
- PWA: `manifest.webmanifest`、Apple touch icon、静的アセット限定の Service Worker。REST レスポンス、認証付き URL、楽曲、カバー画像の API レスポンスは SW に保存しません。HTTPS で Safari の共有メニューから「ホーム画面に追加」を利用できます。
- プレイリスト Export: Airsonic Web UI へのリダイレクトを廃止。既存 subsonicRequest で `getPlaylist.view` の生の API 応答を取得し、`path` が欠落した曲に限って `getSong.view` を呼びます。曲順、重複、日本語を保持。M3U8/M3U（両方 UTF-8）、#EXTINF の有無、相対パスそのまま／Linux・macOS ルート／Windows ドライブ・UNC ルートを選択できます。ファイル生成はクライアントのみ。API 取得後、Save file を明示的に押すと Blob と download 属性で保存します。Web Share API が利用できる場合は Share file も表示します。
- 「Download audio」は原音と UTF-8 の M3U8 を1つの ZIP に保存します。全ファイルを同じ場所に展開してください。M3U8 は収録順の連番付きファイル名だけを参照します。「Music library root」は単独の「Export」で使用します。
- ZIP32 の上限はアーカイブ全体で 4 GiB 未満、最大 65,533 曲です。メモリや空き容量によっては、より小さい ZIP でも保存できない場合があります。
- 「Settings → Language」で English（初期値）または日本語を選択し、「Save／保存」でブラウザに記録します。

## プレイリストエクスポート手順

Settings の Application Name の下にある Playlist Export で、既定の形式・ファイルパス形式・音楽ライブラリルート・#EXTINF の有無を設定し、既存の Save を押してください。設定は既存の LocalStorage の Settings に保存されます（ブラウザー・オリジンごと）。Export を開くたびにこの既定値を読み込み、ダイアログ内での変更は今回の出力だけに適用されます。旧設定に項目がない場合は M3U8、API path unchanged、#EXTINF ありになります。Settings の Reset は従来どおり全設定の保存データを削除するため注意してください。

1. Library → Browse（狭い画面）→ Playlists → 対象の保存済みプレイリスト。
2. Export を押し、曲情報を取得。
3. 保存済みの既定値を確認し、必要に応じて今回だけ File format、File paths、Include #EXTINF metadata を変更。
4. Save file（対応機種では Share file も選択可能）。

API のパスが `Artist/Album/Track.mp3` の例:

|設定|出力パス|
|---|---|
|API path unchanged|`Artist/Album/Track.mp3`|
|Linux/macOS root = `/mnt/music`|`/mnt/music/Artist/Album/Track.mp3`|
|Windows root = `M:\Music`|`M:\Music\Artist\Album\Track.mp3`|
|Windows UNC = `\\server\music`|`\\server\music\Artist\Album\Track.mp3`|

API が絶対パスを返す場合は API path unchanged を使います。複数ライブラリの絶対パス復元は API の返却値に依存するため、単一ルートでは解決できない場合があります。不明なパスを推測せず、欠落が残る場合はエラーにして不完全なプレイリストの保存を防ぎます。音源そのものをダウンロードする機能ではありません。出力は保存済みサーバー側のプレイリストです（未保存の並び替えは先に Save）。認証 URL やストリーミング URL は出力しません。

## ソースの変更・再ビルド

添付 ZIP に含まれる vendor バンドルを再利用するため、ネットワーク不要のビルドを追加しています。`dist` の vendor JS/CSS は削除せずに実行してください。

```bash
python3 tools/build-offline.py
node tests/test-export.cjs
```

ソースは `app/`、配布用ファイルは `dist/` です。従来の Grunt ビルドも残しています（Bower 依存解決・旧ビルドの実行は今回未検証）。PWA の完全な静的アセット一覧を生成するため、今回は offline build を推奨します。

## テスト結果と残作業

- Node.js: M3U/M3U8 生成、Unicode、重複、単一曲、空リスト、不完全応答、相対パス変換、UNC、認証 URL 拒否等の 13 アサーションが通過。
- 全アプリ JavaScript の `node --check`、配布 index のローカルファイル参照確認を実施。
- Chromium: ネットワークが禁止された実行環境のため HTML/CSS/JS を in-memory に読み込んだテストで、1366x768 と 375x667 の両方にて設定、モック Subsonic API、プレイリスト取得、getSong フォールバック、M3U8 内容生成、キュー、WAV 音声再生・自動曲送りを確認。実際の HTTP 通信、ファイル保存ダイアログ、実機 Safari の検証ではありません。モックのダウンロードは生成内容・ファイル名の検証です。
- HTTP ブラウザ結合テストはこの環境の `ERR_BLOCKED_BY_ADMINISTRATOR` で開始できませんでした。Firefox および WebKit のブラウザー実行ファイルもありませんでした。iOS 実機、Airsonic 実サーバー、バックグラウンド／ロック中の連続再生、PWA インストール・キャッシュ・共有メニューは未検証です。
- 既存 AngularJS / jQuery 等の更新は今回は対象外です。Archive.org、Podcasts、Jukebox 等の全機能回帰確認は行っていません。新規認証方式は未実装です。

### 本番接続前の追加テスト

Firefox、Chromium、WebKit 用のローカル mock HTTP テストを同梱しています。Python Playwright が使える環境で次のように実行できます。

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install playwright
python -m playwright install firefox webkit chromium
python tests/smoke-browser.py --browser firefox
python tests/smoke-browser.py --browser webkit
python tests/smoke-browser.py --browser chromium
```

実機確認: PC Firefox でログイン・検索・プレイリスト・再生・シーク・音量・保存・画面リサイズを確認。iPhone Safari でタップ再生、縦横回転、スリープ、曲終了時の次曲、コントロールセンター、Bluetooth、M3U8 の「ファイル」保存、ホーム画面からの起動を確認してください。自動再生制限により非同期 API 取得直後に再生できない場合は Play をタップして再開します。iOS のバックグラウンド制約を解除するものではありません。

`tests/smoke-embedded.py` はネットワークなしの Chromium 用検証ハーネスです。テスト内でのみ Angular の通信・URL・ストレージ等をモック化しており、実際の配布コードにこれらの変更は含まれません。
