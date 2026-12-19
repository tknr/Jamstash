# DJ Mode 0.2.9 — PCM Key Lock 初期化・診断修正

## 対象

0.2.8 に対する差分。iPhone SE3 Safari において HTTPS 接続でも
「PCM 24 kHz · ... · Key lock unavailable」と表示された問題に対応する。
実機での失敗原因は未確定。今回は原因候補への対処と診断情報追加を行う。
シーク操作、BPM解析、波形描画、PCMのメモリ上限・音程補正アルゴリズムには変更を加えない。

## 変更

- DJを開くユーザー操作内で、必要に応じてAudioContext.resume()を呼ぶ。
  resumeが保留されても最大800 msで次の処理へ進む。
- HTTPS等のSecure ContextとAudioWorklet APIの有無を明示的に判定。
- 同一オリジンの絶対URL player/dj-keylock.js?v=029 を指定し、モジュールを読み込む。
  0.2.8の古いモジュールを不正にReadyと判定しないよう、processor名をバージョン化。
- addModuleの成功後にノード構築とspeedパラメータを検証する。
  この確認用ノードは音声出力に接続せず、PCMまたはDSPバッファを確保しない。
- addModuleの失敗はエラー名・メッセージと、キャッシュしない実GETの
  HTTPステータス、Content-Typeで診断。HTML/loginページ、404、通信エラーを区別。
  正常なJavaScriptを取得でき、addModuleが明示的に失敗した場合は、
  両デッキ停止中にクエリのない正規URLを用いて自動再試行する。
  タイムアウトしたaddModuleには自動で重ねてロードしない。
- addModuleは6秒、診断GETは4秒で待機を終了する。手動再試行は
  1回目を含めて1つのDJセッションにつき最大4回。
  タイムアウト後に古いロードが完了しても重複登録を防止する。
- ControlsにKey Lockの状態・診断詳細・Retry Key Lockを追加。
  MonitorのMix画面には短い状態のみ表示。
- Retry Key Lockは両デッキ停止中にのみ可能。
  再試行のためのAudioContext再生成・suspend・PCM再デコードは行わない。
  初期化中にPlayした場合も従来のLock OFFのPCM再生が可能。
- ノード生成またはDSP実行時にエラーが発生したデッキは従来どおり
  Lock OFFの直接PCM経路にフォールバック。もう片方の音声ノードは変更しない。
- Key LockのON/OFFは従来どおり対象デッキの停止中に行う。

## 実機手順

1. build.shを実行し、iPhone SE3でHTTPSのJamstashを再読み込みする。
2. DJ画面のヘッダーが0.2.9になっていることを確認。
3. Controlsを開き、上部 Key Lock の表示と診断内容を確認する。
4. Failedなら両デッキを停止した状態でRetry Key Lockをタップ。
5. Readyになったら、PCM 24 kHz (Eco)で楽曲をLoadし、停止中にKey lockをON。
6. Deck BでSync・Bendし、テンポと音程補正、両デッキの同時再生を確認。
7. 失敗した場合はKey Lock診断欄全体のスクリーンショットを採取する。

診断例（値は環境によって異なる）:

- Secure Context: Yes / API: Available
- Module: Ready
- AudioContext: running / 48000 Hz
- Attempts: 1/4
- Versioned URL /app/jamstash/player/dj-keylock.js?v=029
- HTTP 503 · text/plain（モジュール初期ロード失敗時など）

Secure Context: Noの場合、HTTPSの証明書の信頼状態などを確認する。
HTTP 200かつ正しいJavaScript MIMEでも失敗する場合、Workletエラーと
AudioContext状態を基に次の調査を行う。証明書の検証を無効にする必要はない。
4回失敗した場合はDJを閉じて開き直す。別接続先での比較も可能。

## テスト

Nodeテスト:

    node tools/dj-analysis-test.js
    node tools/dj-queue-test.js
    node tools/dj-render-test.js
    node tools/dj-audio-test.js
    node tools/dj-keylock-test.js
    node tools/dj-keylock-init-test.js

dj-keylock-init-test.jsはSecure Context、API不足、resume保留、
addModule失敗、GET/MIME診断、正規URL再試行、登録済みノード確認、
タイムアウト・遅延登録、上限、再生中の再試行禁止、終了中の非同期処理を検証。
dj-audio-test.jsには実行時経路のフォールバック、他デッキの連続再生、
dj-keylock-test.jsには重複登録防止と確認用ノードの検証を追加。

Playwright WebKit:

    ./run_dj_engine_smoke.sh --headless

既存の自動テストにモジュールの実HTTP 503→Lock OFFのPCM再生→
停止中のRetry→同じPCMでLock ONの検証を追加。
このテスト環境ではPlaywright WebKit本体が未導入のため、
ブラウザテストの実行結果は利用者環境で確認する。
