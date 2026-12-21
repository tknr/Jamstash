# DJ Mode 0.2.14 — Auto Loop / Manual Loop

0.2.13 の Quantize、Beat Jump、CUE、Hot Cue、Mix 操作を引き継ぐ。

- **Auto**: ¼ / ½ / 1 / 2 / 4 / 8 / 16 / 32 / 64 拍（初期4拍）。Beat Grid が必要。Q ON なら現在位置を最近傍の拍へ補正し、OFF なら現在位置を始点にする。
- **IN / OUT**: 現在位置をそれぞれ始点・終点として設定。Q ON では両方とも拍に補正する。有効な範囲が確定したらループする。OUT が IN 以下、曲の範囲外、または短すぎる場合は有効化しない。
- **Exit / RE**: Exit で現在位置から通常再生を継続し、RE (Reloop) で直前の範囲の IN に戻る。停止・再開で範囲を保持する。
- **×2 / ÷2**: IN は固定、長さを変更する。範囲が不正になる操作は無効。
- **波形**: IN とループ範囲を表示。緑の強調表示はループが有効、薄い表示は再利用可能な範囲。Mix の詳細波形でも範囲を確認できる。
- **Mix**: Jump / Pads / Loop / Loop edit を切り替える。Quantize は各デッキ共通の位置で操作できる。
- **Pitch / Key Lock**: PCM のループ境界はサンプル単位に丸め、AudioBufferSourceNode の loopStart/loopEnd を使用する。境界ごとに音声ノードや Key Lock を再生成せず、Pitch や Bend の変更でもソース秒の範囲は変化しない。Key Lock スイッチの再生中の制限は既存仕様のまま。再生位置も同じ範囲に折り返す。
- **範囲外のシーク・CUE・Beat Jump**: Loop を Exit してから移動する。ループ範囲は同じトラックのロード中のみ保存し、再ロードや DJ 終了でリセットする（永続化しない）。
- **PCM Eco / PCM 44.1 kHz**: 最小15 ms。通常の Stream / Preload は HTMLMediaElement の非同期シークによる近似ループで最小1秒（短いループの選択肢を無効化）。ブラウザやネットワークによって境界に無音・遅延が生じ得るため、精密なループは PCM を推奨する。シークが繰り返し失敗する場合は Loop を解除する。

## 回帰テスト
```bash
./install_webkit.sh
./run_dj_beatgrid_release.sh
./run_dj_engine_smoke.sh --headless
```

- Node: Auto/Manual の範囲、Quantize、1,000回の数値的折り返し、両デッキの100周以上の模擬クロック、Pitch変更と Exit。
- Playwright: Firefox 162.0.1 / WebKit 27.2 / Chromium 159.0.8154.6（Edge 159 代替）でビルド済みアプリ、Beat Grid と PWA の回帰、Loop UI、通常再生の折り返しを検証する。
- 音声エンジン: WebKit / Chromium の実 AudioContext で両デッキ同時に100周以上の PCM ループ、Key Lock、Bend、Exit、RE、停止・再開、相手デッキへの影響を検証する。生成 WAV を使用する。音声グラフ上の信号を計測し、スピーカー出力の実測ではない。

### リリース検証結果（2026-12-21）

| テスト | 0.2.13 | 0.2.14 |
| --- | --- | --- |
| Node DJ / PWA・Grunt clean build・実行時資産検証 | PASS | PASS |
| Firefox 162.0.1 — dist Beat Grid・PWA | PASS | PASS |
| WebKit 27.2 — dist Beat Grid・PWA | PASS | PASS |
| Chromium 159.0.8154.6 — dist Beat Grid・PWA | PASS | PASS |
| WebKit 27.2 — engine smoke | PASS | PASS |
| Chromium 159.0.8154.6 — engine smoke | PASS | PASS |

環境制約により依存導入済みのノードモジュールを使用し、リリーススクリプトの Node テスト・Grunt ビルド・ブラウザテストを個別に実行した。音声エンジンは `run_dj_engine_smoke.sh --headless` を実行した。0.2.14 では各ブラウザで Loop UI と通常 Stream の2回以上の折り返しを確認。WebKit と Chromium で同時 PCM 100周以上、連続32回の Beat Jump、Bend 中の速度変更と解除後の復帰、再生信号、相手デッキへの影響を確認した。Firefox での PCM 音声エンジンの100周テスト、実機 iPhone Safari / Microsoft Edge 本体およびスピーカー出力の実測は含まない。

### r1: 実環境での音声テスト対策

0.2.13 r1 の native Preload と連続 Beat Jump 修正を統合した。最終ソース・再ビルド済み dist について Firefox 162.0.1 / WebKit 27.2 / Chromium 159.0.8154.6 の Beat Grid・Loop・PWA テスト、WebKit / Chromium の音声エンジンテスト（65msの負荷を伴う32回Jump、同時PCMループ100周以上）を再実行し合格した。ブランチ間の移動時にビルドによる dist 差分が残る場合は、0.2.13の仕様書に記載した生成物のみの退避手順を用いる。

### r2: Native Preload デコーダー障害復旧

0.2.13 r2 の初回 Blob 再試行・異常な長さのメタデータ検出・MIME 別名正規化を統合した。失敗デッキ専用の新しい MediaElementAudioSourceNode を接続し、旧接続を解放する。PCM Loop / Key Lock の処理および相手デッキの音声グラフは変更しない。WebKit / Chromium の音声エンジンでは実デコーダー障害注入からの復旧、正常な時間情報、両デッキの音声信号、32回 Jump、同時 PCM Loop 100周以上を確認した。
