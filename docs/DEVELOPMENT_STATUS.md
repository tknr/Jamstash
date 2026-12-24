# Jamstash Development Status

更新基準: 2026-12-24（JST）。新しいリリース・実機確認・仕様変更時に更新する。
固定的な開発環境・方針は [AI_CONTEXT.md](AI_CONTEXT.md) と [../AGENTS.md](../AGENTS.md)。

## 現在の確認済みベース

- DJ Mode: **0.2.15-r1**（Jamstash 本体の package.json バージョン 4.7.4 とは別管理）
- GitHub ブランチ: `feature/dj-mode-0.2.15-r1`
- 確認時の HEAD: [ce66171ec778348964d28ef12f1df6800b9d829d](https://github.com/tknr/Jamstash/commit/ce66171ec778348964d28ef12f1df6800b9d829d)
- ユーザーによる 0.2.15-r1 の実機確認と push が完了。以下のテスト結果は添付ログと既存検証に基づく。
- この文書追加は DJ Mode のバージョンを変更しない。

## 確認済みの開発内容

| バージョン | 実装済み機能 |
| --- | --- |
| 0.1～0.2 | 2 Deck、Pitch、Bend、Tempo Sync、Key Lock、CUE/Hot Cue、クロスフェーダー、BPM解析・波形 |
| 0.2.5～0.2.9 | Stream / Native Preload / PCM、両デッキ PCM、再生安定化、Key Lock 初期化・復旧 |
| 0.2.10～0.2.11 | 俯瞰・詳細波形からのシーク、低レイテンシー再生 |
| 0.2.12 | Beat Grid 解析・表示・編集・保存・復元、Worker/PWA の配置修正 |
| 0.2.12-r1/r2 | Mix への Monitor・Key Lock・Level、PCM Eco 既定、離脱モーダル撤去、3ブラウザ検証 |
| 0.2.13 | Deck 別 Quantize、CUE/Hot Cue 位置補正、Beat Jump 1～64、連続 Jump 安定化 |
| 0.2.14 | Auto/Manual Loop、EXIT/RELOOP、×2/÷2、波形上の範囲表示、Loop 中の Pitch・Key Lock |
| 0.2.15 | コンパクト Mix 画面の Loop 操作パネルとヒット領域修正 |
| 0.2.15-r1 | Font Awesome Free SVG、状態連動アイコン、アクセシブルな操作名、オフライン表示 |

仕様の詳細: [0.2.12-r1](DJ-0.2.12-r1.ja.md)、[0.2.12-r2](DJ-0.2.12-r2.ja.md)、
[0.2.13](DJ-0.2.13.ja.md)、[0.2.14](DJ-0.2.14.ja.md)、
[0.2.15](DJ-0.2.15.ja.md)、[0.2.15-r1](DJ-0.2.15-r1.ja.md)。

## 直近リリースの検証

| テスト | 0.2.15-r1 結果 |
| --- | --- |
| Node DJ/PWA 単体・構文確認・Grunt 新規ビルド | PASS |
| Firefox 162.0.1 / dist Beat Grid・UI・PWA | PASS |
| WebKit 27.2 / dist Beat Grid・UI・PWA | PASS |
| Chromium 159.0.8154.6 / dist Beat Grid・UI・PWA（Edge 代替） | PASS |
| WebKit / PCM・Native・音声エンジン smoke | PASS |
| Chromium / PCM・Native・音声エンジン smoke | PASS |
| ユーザーの実機確認 | 完了報告あり（個別環境の詳細は別途確認） |

検証範囲には両 Deck の Quantize/CUE/Hot Cue/Beat Jump、32回連続 Jump、
Auto/Manual Loop、両 Deck 同時 PCM 100周超 Loop、Pitch/Key Lock、5画面サイズ・4パネルの
ヒット領域と波形非重複、PWA オフライン・アイコン・旧キャッシュ清掃、
ページ移動時の不要な確認ダイアログ非表示が含まれる。

ユーザーの 0.2.15-r1 smoke ログでは準備済み PCM Key Lock の pointerdown → 音声グラフ信号が
WebKit 42.0 ms、Chromium 30.4 ms。スピーカー出力の物理的な遅延ではない。
Firefox の PCM 音声エンジン smoke と Edge 本体はこの自動検証マトリクスに含まれない。
Yarn の既存 peer dependency 警告は残るが、直近ビルドは成功した。

## 未解決事項・現行仕様の制限

- SYNC は相手 Deck の BPM に一度合わせる Tempo Sync のみ。
  拍位置、Master Deck、位相の継続的な追従は未実装。
- Beat Grid は一定テンポを基本とする。倍/半 BPM や長いイントロ、テンポ変動などは
  解析結果によって手動補正が必要。
- PCM は両 Deck 合計 192 MiB の容量上限。Eco (24 kHz) と HQ (44.1 kHz) を維持する。
- Native Stream/Preload の Loop はメディアシークによる近似処理（最小1秒）。
  精密・短い Loop は PCM を推奨する。PCM の Loop 最小は15 ms。
- Loop 範囲は同一ロード中のセッション状態。曲の再ロード・DJ終了後の永続化は未実装。
- 3 Band EQ、Filter、VU Meter、FX、DJ Library の一括解析・Saved Loop、MIDI は今後の候補。
- iOS MIDI 接続、独立ヘッドホン出力、実機の物理レイテンシーは別途検証が必要。

## 次の課題: DJ Mode 0.2.16（開発方針案）

ベース: `feature/dj-mode-0.2.15-r1`。
次のブランチ候補: `feature/dj-mode-0.2.16`。

- [ ] Tempo Sync の互換性を維持し、Beat Sync と切り替え可能にする。
- [ ] BPM・Beat Grid・共通 AudioContext のクロックを使い、SYNC 操作時に拍位相を補正する。
- [ ] Master Deck の A/B 指定、AUTO / Manual、基準デッキの状態表示。
- [ ] Phase Meter、先行/遅延方向と位相差、Grid 不明時の無効表示。
- [ ] Key Lock / Loop / Pitch Bend / Quantize と共存し、無関係な Deck と保存データを変更しない。
- [ ] Pitch Range 超過、未解析、停止、曲端、Loop 範囲等で安全に制御する。
- [ ] Mix の省スペース化と既存の5画面サイズ・操作パネルの非重複を維持する。
- [ ] 位相差、60秒以上のドリフト、Master切替、安定した低レイテンシー再生の回帰テスト。
- [ ] 既存のリリースゲートに新規テストを統合し、指定ブラウザで合格する。

PCM の同期後位相差 30 ms 以下（120 BPM）は提案された初期目標で、達成済みの数値ではない。
0.2.16 は一度の同期を先行し、継続位相補正・Master Pitch への自動追従は次段階とする。

## 将来ロードマップ（案・未実装）

| バージョン候補 | テーマ |
| --- | --- |
| 0.2.17 | Advanced Sync（Tempo Follow、Bar Sync、Quantized Start） |
| 0.2.18 | Mixer & EQ（3 Band EQ、Filter、VU Meter、Gain） |
| 0.2.19 | FX Engine |
| 0.2.20 | DJ Library（一括解析、BPM検索、Saved Loop） |
| 0.2.21 | MIDI Controller（Vestax Spin 2、MIDI Learn 等） |
| 0.3.0 | 統合・安定化 |

ロードマップはユーザーの次回指示・実機結果に応じて更新する。
