# Jamstash Development Status

更新基準: 2026-12-26（JST）。新しいリリース・実機確認・仕様変更時に更新する。
固定的な開発環境・方針は [AI_CONTEXT.md](AI_CONTEXT.md) と [../AGENTS.md](../AGENTS.md)。

## 実機確認済みベース

- DJ Mode **0.2.16**（Jamstash 本体 4.7.4 とは別管理）
- ユーザーによる実機確認と `feature/dj-mode-0.2.16` への push が完了。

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

## 0.2.15-r1 の検証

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

- 0.2.17 の SYNC は単発、LOCK は継続同期。80 ms 超の位相差は手動再同期が必要。
- Beat Grid は一定テンポを基本とする。倍/半 BPM や長いイントロ、テンポ変動などは
  解析結果によって手動補正が必要。
- PCM は両 Deck 合計 192 MiB の容量上限。Eco (24 kHz) と HQ (44.1 kHz) を維持する。
- Native Stream/Preload の Loop はメディアシークによる近似処理（最小1秒）。
  精密・短い Loop は PCM を推奨する。PCM の Loop 最小は15 ms。
- Loop 範囲は同一ロード中のセッション状態。曲の再ロード・DJ終了後の永続化は未実装。
- 3 Band EQ、Filter、VU Meter、FX、DJ Library の一括解析・Saved Loop、MIDI は今後の候補。
- iOS MIDI 接続、独立ヘッドホン出力、実機の物理レイテンシーは別途検証が必要。

## DJ Mode 0.2.16

開発ブランチ `feature/dj-mode-0.2.16`。[操作・検証手順](DJ-0.2.16.ja.md)。

- Tempo（既定）は従来の速度合わせを維持。Beat は両 Deck 再生中に Master 以外の SYNC で
  一度だけ Grid のテンポと位相を合わせる。AUTO / A / B 切替、先行・遅延を示す Phase Meter を追加。
- PCM は共通 AudioContext 時刻を使用。Native はシーク精度に依存する。Loop 外への移動を防ぎ、
  範囲超過・未解析・停止・Bend 中は補正しない。保存形式、解析、Key Lock 処理は変更しない。
- リリーステストに Grid 計算、5 画面サイズのヘッダー、3 ブラウザの PCM クリック測定を追加。
  120 BPM で 60 秒以上を測り、各拍の位相差の絶対値が 30 ms 以下か確認する。

### 0.2.16 自動検証（2026-12-26）

Debian 13 のヘッドレス環境で Node DJ/PWA、構文、新規 Grunt ビルド、3 ブラウザの
dist UI・PWA、ソース版の PCM 測定、WebKit / Chromium の音声エンジン回帰が合格。
Firefox の音声出力には PulseAudio の仮想出力を利用。同期試験は合成クリック、PCM Eco、
Key Lock OFF。120 BPM で 60.5 秒間の音声グラフを測定したリリーステストの結果を示す。

| Playwright | 最初の差 (ms) | 最大絶対差 (ms) | ドリフト (ms) |
| --- | ---: | ---: | ---: |
| Firefox 162.0.1 | +0.023 | 0.680 | +0.658 |
| WebKit 27.2 | 0.000 | 0.000 | 0.000 |
| Chromium 159.0.8154.6（Edge 代替） | 0.000 | 0.000 | 0.000 |

小数第 3 位までの測定値で、実音源や出力機器での保証値ではない。
別途、Key Lock・Quantize・Loop 併用、Master 切替、保存値の維持も確認した。
0.2.16 はその後ユーザーが実機確認済み。物理出力の同期精度の測定値は未報告。

## DJ Mode 0.2.17

開発ブランチ `feature/dj-mode-0.2.17`。[操作・検証手順](DJ-0.2.17.ja.md)。

- Tempo / Beat / Bar、Master 交代時の追従、LOCK、再生予約、Mix の Sync パネルを追加。
- 既存の SET 1 に 3 / 4 拍の選択を追加。Grid の保存形式、解析、PWA 保存範囲は維持。
- iPhone SE3 Safari での実機確認は未実施。

### 0.2.17 自動検証（2026-12-26）

合成クリック、PCM Eco、Key Lock OFF の音声グラフ測定。数値は絶対値の最大、単位 ms。
予約開始は両 Deck のクリックと予約時刻との差を測定した。

| Playwright | 120 BPM 60.5 秒の拍ずれ | 1 小節予約の開始誤差 |
| --- | ---: | ---: |
| Firefox 162.0.1 | 5.805 | 0.023 |
| WebKit 27.2 | 0.000 | 0.023 |
| Chromium 159.0.8154.6（Edge 代替） | 0.023 | 0.000 |

- Firefox は予備試験で最大 44.195 ms。仮想 PulseAudio の PULSE_LATENCY_MSEC=30 で再試験し基準内。
  実機の物理出力や異なる負荷での精度は保証しない。
- Chromium で別途 4 拍 Loop × 両 Deck、Beat LOCK の 10 分連続測定。1,202 拍、最大差 0.023 ms。
- 3 ブラウザで予約取消と Master 切替各 100 回、Tempo / Bar LOCK、CUE、Hot Cue、Bend、
  Key Lock、Beat Jump、5 画面サイズの Mix、PWA の検証に合格。
- 音声エンジン回帰は WebKit と Chromium で合格。WebKit の初回は時計復旧回数で失敗し、
  Firefox 用の仮想出力を外して再実行。準備済み PCM Key Lock の入力からグラフ出力までは
  WebKit 29.0 ms、Chromium 30.5 ms。

## 将来ロードマップ（案・未実装）

| バージョン候補 | テーマ |
| --- | --- |
| 0.2.18 | Mixer & EQ（3 Band EQ、Filter、VU Meter、Gain） |
| 0.2.19 | FX Engine |
| 0.2.20 | DJ Library（一括解析、BPM検索、Saved Loop） |
| 0.2.21 | MIDI Controller（Vestax Spin 2、MIDI Learn 等） |
| 0.3.0 | 統合・安定化 |

ロードマップはユーザーの次回指示・実機結果に応じて更新する。
