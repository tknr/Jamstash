# Jamstash DJ Mode 0.2.10 — シーク操作

対象は 0.2.9 適用済みのソース (feature/dj-mode-0.2.9)。
0.2.9 の Key Lock 診断・再初期化、PCM Eco/HQ、BPM 解析、Mix レイアウトは維持。

## 操作

- **全体波形** (Mix 上部および Controls): タップで曲全体の位置に移動。ドラッグは
  白いマーカーと Seek 時刻をプレビューし、指/マウスを離した時に確定する。
- **拡大波形** (Mix 中央の A/B): 左へドラッグすると先の位置、右へドラッグすると
  手前の位置に移動。タップは赤い中央線を基準に、その位置へ移動する。
  8 s / 4 s / 16 s の表示幅および playbackRate に応じて移動量を計算する。
  変更先は Seek m:ss.xx として表示。曲の先頭・末尾でクランプする。
- Controls の Seek スライダーでもプレビュー後に確定する。
  縦スクロール・pointercancel・フォーカス喪失・画面切替・ロード・終了では
  未確定のシークを破棄する。
- 停止中に拡大波形で位置を微調整 → SET / Set CUE で保存。
  CUE / Hot Cue 1–4 の従来操作と IndexedDB 保存形式は変更しない。
- PC では波形に Tab でフォーカスし、矢印で 0.1 秒、Shift+矢印で 1 秒、
  Home / End で先頭 / 末尾に移動できる。

## 音声処理

- ドラッグ中は audio.currentTime や PCM BufferSource を更新しない。
  再生中は元の音声が進行し、停止中は無音のまま。
- 1 回の確定につき、対象デッキだけのシークを行う。PCM では
  再生中の波形/スライダーシークのみ 8 ms のゲインランプで旧音声から
  新音声へ移行する。旧 voice は最大 1 個/デッキ、同じ AudioBuffer を参照する。
  onended または 80 ms の時間制限で解放し、再シーク・停止・ロード・終了時にも解放。
- 新 PCM voice に現在の playbackRate と Key Lock 設定を引き継ぐ。
  Shared AudioContext、反対デッキ、クロスフェーダー、192 MiB PCM 予算は変更しない。
- 0.2.9 の Worklet DSP は変更していないため dj-keylock.js の登録名 / v=029 は維持する。
- Stream / Preload(native) は HTMLMediaElement に確定時だけ位置を設定する。
  HTTP Range や読み込み状況による待ち時間は依然として発生し得る。
- スクラッチ、音声付きスクラブ、ビートグリッドに対する量子化は未実装。
  PCM Key Lock の内部状態はシークでリセットされる。8 ms のランプは
  クリック抑制を目的とするもので、全曲・全端末の完全無音切れを保証しない。

## テスト

    node tools/dj-analysis-test.js
    node tools/dj-queue-test.js
    node tools/dj-render-test.js
    node tools/dj-audio-test.js
    node tools/dj-keylock-test.js
    node tools/dj-keylock-init-test.js
    node tools/dj-seek-test.js
    ./run_dj_engine_smoke.sh --headless
    ./build.sh

既存 smoke に、両 PCM Key Lock 再生中の全体波形・拡大波形・キャンセル・
シークスライダー、停止中シークと CUE、他方の source 継続を追加。
実曲は従来どおり --track-a / --track-b を指定して検証可能。

## 実機確認

1. HTTPS の Jamstash を再読み込みし、DJ 0.2.10 と Key Lock: Ready を確認。
2. 両曲を PCM 24 kHz (Eco) でロードし、停止中に Key Lock を ON。
3. A を再生し、B の全体波形と拡大波形をドラッグ。指を離すまで位置が
   確定しないこと、A の音が止まらないことを確認。B で SET → CUE。
4. B も再生し、A/B それぞれで同じ操作を行い、速度・音程維持・
   クロスフェーダー・音切れ・ノイズを確認。
5. Monitor で wait/stall/pause を確認。縦/横表示の切替や指の操作キャンセルで
   意図しないシークが発生しないこと、再生ボタンが見切れないことを確認。
6. Firefox でマウスとキーボード、iPhone SE3 Safari でタップと横ドラッグを確認。

開発環境では Node の単体回帰テストを実施。Playwright の WebKit / Chromium
実行用バイナリが不足しており、この環境では本バージョンの実ブラウザ smoke と
Jamstash 全体ビルドは未確認。Ubuntu 24 の既存テスト環境で上記を実行すること。
