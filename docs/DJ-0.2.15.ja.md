# DJ Mode 0.2.15 — Loop操作パネルの修正

0.2.14 の Loop Engine は実装済みだが、非ポートレート Mix 画面では
Deck A の詳細波形が操作パネルの行に重なっていた。
DOM 上でボタンが可視でもクリック／タップが波形に吸収される。
0.2.15 は既存の Loop Engine を保持し、詳細波形を独立した行へ移し、
両デッキの Jump / Pads / Loop / Loop edit の操作を復旧する。

## 操作

1. Queue に曲を入れ、DJ を開く。精密なループには PCM 24 kHz (Eco)
   または PCM 44.1 kHz を Engine (next Load) で選び、Load する。
2. Beat Grid 解析完了を待つ。必要に応じて Q を ON にする。
3. Controls では Loop の全操作が表示される。Mix では上部の選択欄から
   Loop (拍数・Auto・Exit・RE) または Loop edit (IN・OUT・÷2・×2) を選ぶ。
   Q は両パネルに共通。Deck A/B の設定は独立する。
4. Auto: 拍数 (¼〜64) を指定し Auto。Manual: IN を押し、後の位置で OUT。
   停止中は波形をタップして位置を設定できる。Q ON のとき IN/OUT は拍に補正される。
5. 緑の波形範囲は有効なループ。薄い緑は Exit 後の保持範囲。
   Exit で通常再生、RE で保持範囲の先頭へ戻る。÷2/×2 は IN を固定して長さを変更する。
6. Pitch を変更しても元の曲の秒数上の IN/OUT は維持する。
   PCM Key Lock は Play 前に ON。再生中の切替は既存仕様により停止してから行う
   (ループ範囲は Pause/Play で維持される)。

Stream / Preload (native) は1秒未満のループを無効化し、
非同期シークによる近似ループとなる。PCM ではサンプル単位のループを使う。
範囲外へのシーク、CUE、Beat Jump は Exit する。区間はトラック再ロードで消える。

## 検証

- 既存の Node / Beat Grid / PWA / 音声エンジン回帰テストを維持。
- Mix の両デッキで Auto / Exit / RE、Deck A で Manual IN/OUT / ÷2 / ×2 を実際のクリック・タップで操作。
- 375×667、375×540、667×375、667×300、1366×768 の各画面で
  全パネルの各コントロールの矩形と中心点のヒットテストを行う。
  詳細波形との重なりも検出するため、0.2.14 の不具合を再発見できる。
- 既存の PCM 両デッキ100周以上のテストに加え、実 Pitch フェーダーの変更で
  再生速度が変化し、ループの境界・音声ノード・Key Lock が維持されることを検証。

- 狭い画面では拍数のセレクターをコンパクト表示にし、
  上部の Loop edit 表示の幅も確保する。

## リリース検証結果（2026-12-24）

- Node DJ / PWA、構文チェック、Grunt clean build、実行時資産検証: PASS
- Firefox 162.0.1 — dist Beat Grid / Loop / Mix (実クリックとヒットテスト) / PWA: PASS
- WebKit 27.2 — 同上 (375×667 のタップを含む): PASS
- Chromium 159.0.8154.6 — 同上 (Edge 159.0.4402.72 の代替): PASS
- WebKit / Chromium — 音声エンジン、同時 PCM 100周以上、Pitch フェーダー、Key Lock、32回 Jump: PASS
- WebKit の 375×667 追加 UI 監査で両 PCM ループの表示位置の折り返しと Pitch +4% を確認。

依存導入済みの環境でリリーススクリプトの Node、Grunt、Playwright を個別実行。
音声エンジンは run_dj_engine_smoke.sh --headless を実行。
Firefox の追加 PCM 音声クロック検証は実行環境の AudioContext が進まなかったため未確認
（Firefox の dist での Stream ループ折り返しは合格）。
実機 iPhone Safari と Edge 本体およびスピーカーからの音声の聴感は未確認。

配布パッチはソース・テスト・文書のみ。GitHub 上の 0.2.14 の追加された生成物差分と
衝突しないよう dist は含めず、適用後に run_dj_beatgrid_release.sh で再生成する。
