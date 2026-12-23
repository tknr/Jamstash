# DJ Mode 0.2.15-r1 — SVG アイコン

0.2.15 の操作方法・音声エンジン・Loop/Quantize/Beat Jump の仕様は変更しない。
Mix と Controls で同じボタン、チェックボックス、スライダーを移動して共有する。

| 操作 | アイコン／表示 |
| --- | --- |
| Load | フォルダ（Controls では Load A/B も表示） |
| Play / Pause | 三角／二本線。再生状態に連動 |
| Beat Jump | 左／右矢印と拍数 |
| Pitch Bend / Reset | −／＋／リセット矢印 |
| Key Lock | 閉じた鍵／開いた鍵。元のチェックボックスを保持 |
| Level / Monitor | スピーカー／グラフ。元のスライダー／チェックボックスを保持 |
| Mix / Controls / Exit DJ | ディスク／スライダー／× |
| Auto Loop / Exit / RE | アイコンを補助的に表示。狭い Mix 画面では文字を優先 |

Q、CUE、SET、SYNC、IN、OUT、×2、÷2、Hot Cue 番号、拍数などは
DJ 操作の意味を明示するため残す。Controls では多くの操作に文字ラベルを併記。
アイコンのみのボタンにも aria-label と title を付け、SVG 自体は読み上げ・フォーカス・
ポインター操作の対象にしない。チェックボックスと範囲入力の標準操作を維持する。

## ライセンスと配布

Font Awesome Free 6.7.2 の Solid SVG の必要な viewBox と path のみを
`app/player/dj.js` に収録。Copyright 2024 Fonticons, Inc.
[公式ソース](https://github.com/FortAwesome/Font-Awesome/tree/6.7.2/svgs/solid)、
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。
元の図形データを変更せず、Jamstash で色と大きさを設定する。
`app/FONT-AWESOME-LICENSE.txt` は公式配布のライセンス全文。
Webfont、CDN、Font Awesome の JS ランタイムは不要。
Grunt の dist 配置と同一内容を検証し、PWA の静的シェルにライセンスを含める。

## 回帰テスト

```sh
./run_dj_beatgrid_release.sh
./run_dj_engine_smoke.sh --headless
```

既存の Firefox、WebKit、Chromium（Edge 159 の代替）検証に加え、
SVG の描画・accessible name・状態切替、再生中の無駄な SVG 再生成がないこと、
5 画面サイズ・4 操作パネルでのヒットターゲット、オフライン PWA の
DJ アイコンとライセンスの読み込みを検証する。
Chromium はブランド版 Edge そのものではない。WebKit は iOS Safari 実機を
完全に置き換えるものではないため、iPhone での最終操作確認も推奨する。
