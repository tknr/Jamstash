# DJ Mode 0.2.17 Advanced Sync

0.2.16 の実機確認済みブランチから開発。操作は Mix と Controls で共通。
起動時は Tempo、Master Auto、LOCK と再生予約は OFF。保存済みの Grid、CUE、Hot Cue はそのまま使える。

## 初めて使うとき

1. 両 Deck に曲を Load。PCM 24 kHz (Eco) を推奨。Controls で Grid と実際の拍を確認する。
2. Bar を使う場合は両曲の小節先頭に移動し、拍数 4 または 3 を選んで SET 1 を押す。
   波形の赤い線が小節先頭。自動解析の先頭は仮の位置なので、曲を聴いて確認する。
   SET 1 は表示中の Original BPM と現在位置を保存する。拍数を選ぶだけでは変更されない。
3. A を再生し、上部で M A を選ぶ。Auto は先に再生した側が基準となる。
4. Mix のパネルを Sync に切り替え、B の開始位置を曲の頭拍に合わせる。
   B の OFF を 1 bar に変えて PLAY を押す。WAIT 表示中にもう一度押すと取り消せる。
5. 再生開始後、上部の Tempo を押して Beat、もう一度押して Bar にする。
   B の SYNC は単発、LOCK は継続同期。LOCK 中に A の Pitch を動かし B の追従を確認する。
6. B の LOCK をもう一度押すと現在の Pitch 表示値を維持して解除する。
   B の Pitch 手動操作、停止、モード変更でも解除される。両方再生中に M B に切り替えると A が追従する。

## 同期の動作

| モード | SYNC | LOCK |
| --- | --- | --- |
| Tempo | 従来の BPM 合わせ。停止中も可 | Original BPM に基づき速度を追従 |
| Beat | Grid の直近の拍位相に合わせる | 実効 Grid BPM と拍位相を追従 |
| Bar | 同じ拍子で小節内の位置を合わせる | 実効 Grid BPM と小節位相を追従 |

Beat と Bar は Master 以外の再生中 Deck で使う。LOCK 開始時には一度位置を合わせるため、
音の出る位置が変わる。Loop 外や Pitch 範囲外への同期は行わない。
継続中は約 200 ms ごとに評価し、自動シークはしない。位相の正値は先行、負値は遅延。

| 表示 | 意味 |
| --- | --- |
| ON | 追従中。位相差 10 ms 以内は速度の微調整なし |
| ADJ | 30 ms まで最大 0.6%、80 ms まで最大 2% の速度補正。Pitch 範囲内に制限 |
| HOLD | Bend、シーク中などで追従を一時保留 |
| SYNC! | 80 ms 超。テンポのみ追従。必要なら SYNC で手動再同期 |
| WAIT | 再生予約中 |

Bar で小節長の整数倍でない Loop や Beat Jump を使うと小節内の位置が変わる。
拍だけを維持したい場合は Beat を使う。変拍子、テンポ変動、自動ダウンビート検出は対象外。

## 再生予約

- OFF、Beat、1 / 2 / 4 bars を Deck ごとに選ぶ。Master の Grid 起点を基準にする。
  境界まで 15 ms 以下なら次の境界を使う。曲末や Loop の折り返しを越える予約は行わない。
- 停止中の PLAY、CUE 長押し、登録済み Hot Cue に適用。CUE を離すと試聴は終了する。
  開始位置は自分で選ぶ。予約だけでは速度は変わらない。Master が再生していない場合は即時再生。
- Master 停止、切替、Pitch 操作、シーク、Load、モード変更で予約を取り消す。
  PCM は AudioContext の時刻指定、Native はタイマーでの開始となり、端末やブラウザによって誤差が出る。
- LOCK と予約の設定は楽曲データに保存しない。Key Lock は音程維持用の別スイッチ。

## 検証

通常のリリーステストに 3 拍子・4 拍子の境界、5 画面サイズでの Sync パネル、
PCM 予約開始、100 回の予約取消・Master 切替、Pitch 追従と解除を含める。
長時間試験は通常試験とは別に次を実行する。

```bash
DJ_SYNC_ENDURANCE=1 ./env-chromium159/bin/python tools/dj-engine-smoke.py --browser chromium --sync-only
```

120 BPM と 125 BPM の合成クリックを 120 BPM に合わせ、両 Deck で 4 拍 Loop を有効にして
10 分間の音声グラフ上の位相差を測る。目標は最大絶対差 30 ms 以内。物理出力の測定とは区別する。

iPhone SE3 Safari では縦横での Sync パネル、PLAY 取消、CUE を離したときの停止、
Key Lock と Loop 併用中の Pitch 変更、Bend 後の復帰、Master 交代時の音切れを確認する。
