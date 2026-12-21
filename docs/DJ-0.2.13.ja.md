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
