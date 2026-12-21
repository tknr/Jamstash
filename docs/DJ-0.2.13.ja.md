# DJ Mode 0.2.13 — Quantize / Beat Jump

- Deck A/B 個別の Q: 初期 OFF。CUE/新規 Hot Cue の設定位置を最も近い有効な拍へ補正。既存 CUE の呼出し・波形の自由シークは変更しない。
- Beat Jump: ±1 / 2 / 4 / 8 / 16 / 32 / 64 拍、初期4拍。Q OFF は現在の拍内位相を保持し、ON はグリッドへスナップ。ソース秒基準のため Pitch によって距離が変わらない。トラック端で制限。
- Beat Grid がない場合は Q と Jump を無効化。SET 1 または解析でグリッドを作成する。グリッド表示の ON/OFF は独立。
- Mix の Jump / Pads セレクタで切替。同じ DOM コントロールを Controls と共有する。Hot Cue の削除は Controls の Clear から。
- PCM Key Lock の Jump: 約24 ms の DSP バッファを考慮したクロスフェード。40 ms 内の連続入力は拍数を累積して次の操作をまとめ、最大1つの退役ボイスに制限。相手デッキのクロックと音声ノードには触れない。
- Quantize と Jump 拍数はデッキのセッション状態。CUE/Hot Cue は既存の IndexedDB 保存を利用。Q は発音予約や Beat Sync の動作を変更しない。

リリース前:
```bash
./install_webkit.sh
./run_dj_beatgrid_release.sh
./run_dj_engine_smoke.sh --headless
```
Firefox 162.0.1 / WebKit 27.2 / Chromium 159.0.8154.6 (Edge代替) の実ブラウザで検証する。

## r1: 実環境の回帰テスト対策

- Key Lock中の連続 Jump は、保留中のタイマーがまだ実行されていない場合、40ms経過後も次の入力を同じ待ち行列に累積する。混雑時にも入力を欠落させず、発音切替を必要最小限に抑える。
- native Preload は Blob の取得完了後に Play を有効とする。WebKitが再生操作までメタデータを保留してもロード待ちで停止しない。シークはメタデータ取得後に有効化する。
- 音声テストは、実際の AudioBufferSourceNode.start のオフセットとクロックを検証する。32回の連続Jumpの途中で65msの負荷を加え、開始位置の相殺と2回だけの音声ノード開始を確認する。
- Grunt が生成する追跡済み dist（特に sw.js）は開発環境により更新される。ブランチ切替前に `git status --short` で確認し、生成物のみなら `git stash push -u -m "DJ build outputs" -- dist/` で退避する。テストは `git switch ... && ./run_dj_beatgrid_release.sh && ./run_dj_engine_smoke.sh --headless` のように連結し、切替失敗後に別バージョンをテストしない。

## r2: Native Preload 初回メディアエラー対策

- Fetch 済みのローカル Blob URL では CORS 属性を設定せず、実 Stream URL には引き続き `crossOrigin=anonymous` を設定する。WAV / MP3 の代表的な MIME 別名を正規化する。
- 初回音声出力前の Blob のメディアエラー（手動中断を除く）、または既知のトラック長に対する著しいメタデータ不一致は、ダウンロード済みデータを連続バッファに再構成して新しい Blob URL と当該デッキ専用の新しい HTMLMediaElement / MediaElementAudioSourceNode で一度だけ再試行する。旧 URL と音声グラフ接続を解放し、共有 AudioContext と他デッキのソースを変更しない。再生後の障害では再起動しない。再試行失敗時はメディアエラーコードまたは時間不一致を表示し、エンジンを自動変更しない。
- 実 WebKit / Chromium テストでは初回のみ無効な Blob URL を渡して本物のメディアデコーダーエラーを起こし、新しい URL による復旧、正しい再生時間、再生信号、相手デッキの再生継続を検証する。失敗時はメディアコード、メディアの状態、Blob の MIME とサイズを診断表示する。
- 利用環境の元の失敗についてはメディアコードが不明のため、原因の特定は未完了。再発時の診断を確認する。
