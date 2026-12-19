# DJ Mode 0.2.11 — Low Latency Playback

0.2.10 のシーク、Key Lock、PCM クロック復旧、2 deck ミックスを維持し、
再生指示から音声処理開始までの経路を短縮する。

## 再生経路

- PCM Eco (24 kHz) / PCM HQ (44.1 kHz) のデコード完了後、停止中の
  各デッキに次の再生用 AudioBufferSourceNode、専用 GainNode、
  Key Lock ON なら AudioWorkletNode を1組だけ事前生成・接続する。
- 同じデコード済み AudioBuffer を参照し、アプリ側では PCM の追加コピーを
  作らない。既存の合計 192 MiB の PCM 予約上限を変更しない。
  ブラウザ内部の AudioBufferSourceNode の実装コストは計測対象であり、
  実際のプロセス総メモリが増えないことを保証するものではない。
- Worklet の armed パラメータを 0 にして待機時のリング書き込み、
  相関探索を行わない。Play 時に armed=1 と source.start を同じ
  AudioContext 時刻に予約する。音量、クロスフェーダー、相手デッキは無変更。
- Pause/曲終了後に次の未開始 voice を準備する。停止中のシーク・
  ピッチ変更では同じ voice を再利用し、開始時に最新の位置・速度を適用する。
  Key Lock 切替時のみ待機経路を再作成する。曲変更と Exit で破棄する。
- 停止中の PCM CUE/既存 Hot Cue は位置指定と再生開始を一つの指示にして、
  中間のシーク描画を再生開始より先に行わない。
- 事前生成失敗時は従来の Play 時生成にフォールバックする。Worklet エラーは
  当該デッキのみ Lock OFF へ切替。再生中のシークの8msクロスフェード、
  既存クロック復旧は維持する。
- 他方が再生中の Load で共有クロックの再初期化は行わない。
  新規解析を延期する既存オプションは引き続き選択式（デフォルト OFF）。
- AudioContext は interactive latencyHint を要求（非対応時は従来の生成）。
  PCM の Load 操作時（両デッキ停止中）に既存の短い無音 prime を前倒し。
  Play 時の resume/クロック監視と自動復旧は従来どおり。

## 操作

Mix 画面で PCM かつ AudioContext が running の場合、Play/Pause は
pointerdown に反応する。後続 click は二重切替しない（必要な gesture resume
は行う）。Controls のスクロール操作、Stream/Native、停止・中断状態の
コンテキスト、キーボード/支援技術は従来の click を利用する。
CUE の押している間のプレビューと離したときの復帰は変更しない。

## Monitor

Controls → Monitor を ON にして Mix に戻ると、A/B の PCM 診断行に以下が出る。

- `standby PCM` / `standby lock`: 停止中の準備済み voice。
  `standby lock init` は Worklet の構築確認待ち（Play はブロックしない）。
- `warm` / `cold`: 直近 Play で準備済み voice を使用したか、
  Play 時に作成したか。`warm/init` は voice 事前生成済みだが、
  Worklet の構築確認がまだ届いていなかった場合。
- `start Nms`: 入力イベント時刻（有効な相対タイムスタンプがない場合は
  ハンドラ開始）から source.start() 復帰まで。
- `clock Nms`: 上記から AudioContext.currentTime の初回進行を
  約16ms周期の一時監視で検出するまで。別のデッキが鳴っている場合も
  共有クロックであり、開始したデッキの可聴音を保証しない。
- `DSP Nms`: Key Lock の処理が約24ms分の初期履歴を書き込んだことを示す
  Worklet メッセージの受信まで。音声内容、メッセージ配送とJS実行待ちを
  区別しない。Lock OFF は n/a。未完了は pending、2秒の計測期限は timeout、
  Pause/Seek/Exit 等で中止した場合は cancelled。

これらは内部指標で、物理スピーカーまでの end-to-end latency ではない。
Key Lock の時間伸縮処理の設計上の遅延は従来の約24msのまま。
100ms以内（理想50ms以内）は実機での目標であり保証値ではない。

## 検証

```bash
node tools/dj-analysis-test.js
node tools/dj-queue-test.js
node tools/dj-render-test.js
node tools/dj-audio-test.js
node tools/dj-keylock-test.js
node tools/dj-keylock-init-test.js
node tools/dj-seek-test.js
node tools/dj-latency-test.js
./run_dj_engine_smoke.sh --headless
./build.sh
```

WebKit smoke では準備済み PCM Lock ON/OFF の Play/CUE 時のノード増加が
ないこと、pointerdown で再生開始し click で反転しないこと、生成 WAV の
Analyser で信号が出るまでの時間、DSP ack、両デッキのクロック、音程維持、
シークと相手デッキの継続再生を検証する。生成音の測定は Analyser の
JSポーリングによる graph 内部指標であり、物理出力とは異なる。

iPhone SE3 Safari: 2曲を PCM Eco にロードし、Monitor ON で Lock OFF/ON、
Play/Pause/CUE を数回ずつ繰り返す。他方を再生したまま片方の曲を交換し、
準備済みの表示 / warm / start / clock / DSP、および実際の音の反応と
以前の痙攣が再発していないことを確認する。Wi-Fi/5G も同じ手順で比較可能。

Worklet の登録名とキャッシュキーを 0211 に更新。
`player/dj-keylock.js?v=0211` が HTTPS で配信されることを確認する。
