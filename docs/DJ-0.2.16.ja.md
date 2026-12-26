# DJ Mode 0.2.16 Beat Sync

実機確認済みの 0.2.15-r1 を取り込んだ master の c15090f を基点とする。
操作は Mix と Controls のどちらでも共通。モードと Master の選択は DJ を閉じると初期化される。

## 操作

1. 両 Deck に曲を Load。Controls で Beat Grid の線が実際の拍に合うことを確認する。
   タグと解析値が異なる場合は Grid の BPM を確認する。Grid の表示を OFF にしても計算には使える。
2. 初期状態の **Tempo** では、従来どおり SYNC を押した側の速度だけが変わる。停止中も使用できる。
3. 上部の **Tempo** を押して **Beat** に切り替える。両 Deck を再生する。
   Auto は先に再生した側を Master とし、停止したら再生中の他方へ移る。
   M A / M B は基準を固定する。Master 選択だけでは音は変わらない。
4. **Master 以外の Deck で SYNC を押す**。その時点の Master の実効 Grid BPM と拍位相に一度合わせる。
   例として A が 120 BPM、B が 125 BPM で Master が A の場合、B の Pitch は −4.00% になる。
5. メーターの文字は補正対象の Deck。B +20ms は B が 20 ms 先行、B -20ms は 20 ms 遅延。
   中央が一致で、差は最も近い拍までの半拍以内。停止中、未解析、バッファ待ち等は「—」。
   約 200 ms ごとに再生時計から計算するため、実際の出音の差とは異なる場合がある。

## 動作範囲

- PCM は両 Deck を同じ AudioContext 時刻で比較し、再生中のシークには既存の短いクロスフェードを使う。
  Stream / Native Preload ではメディアのシークに伴う誤差がある。Key Lock の処理遅延は補償しない。
- Beat は各 Grid の BPM と anchorSec を使用する。Pitch は既存の 0.01% 単位。
  両 Deck の再生と有効な Grid が必要。Master 側の SYNC、Pitch 範囲超過、Bend 操作中等は補正しない。
- Loop 中は IN 以上 OUT 未満で最も近い一致位置を選ぶ。候補がなければ位置と速度を維持する。
  Quantize は独立しており、同期位置を再スナップしない。CUE、Hot Cue、Grid、解析データの書き換えは行わない。
- 小節頭の一致、継続的な位相補正、Master Pitch の自動追従は対象外。Bend、手動 Pitch 変更、
  非整数拍 Loop、テンポ変動、Grid 誤差などでずれたら再度 SYNC を押す。

## Ubuntu 24.04.5 LTS での適用と検証

既存の開発環境（Git、Node.js、Yarn、uv、OpenSSL）を使用する。作業ツリーが空の状態で開始する。

```bash
cd ~/src/git/Jamstash
git status --short
git fetch origin master
git switch -c feature/dj-mode-0.2.16 c15090f15189a327fcbad1eafd9c17378abb53fc
patch_file="$HOME/Downloads/firefox/Jamstash-DJ-0.2.16-BeatSync.patch"
git apply --check "$patch_file" && git am "$patch_file"
# 指定バージョンの Playwright 環境が未導入の場合のみ
./install_webkit.sh
./run_dj_beatgrid_release.sh && ./run_dj_engine_smoke.sh --headless
```

Grunt が dist を再生成する。生成物はパッチに含めない。
新規単体テストは node tools/dj-sync-test.js で個別実行できる。
音声測定だけを再実行する場合は次を使う。Firefox では動作する音声出力先を用意する。

```bash
env/bin/python tools/dj-engine-smoke.py --sync-only --browser firefox
env/bin/python tools/dj-engine-smoke.py --sync-only --browser webkit
env-chromium159/bin/python tools/dj-engine-smoke.py --sync-only --browser chromium
```

合成クリック音源の 120 / 125 BPM を 120 BPM に合わせる。PCM Eco、Key Lock OFF で
両 Deck のゲイン出力を AudioWorklet で測り、同期直後の過渡区間を 250 ms 除いてから
60 秒以上の各拍の差を収集する。first は最初の差、peak は絶対値の最大（目標 30 ms 以下）、
drift は最後と最初の差。スピーカーでの測定ではない。Key Lock ON は別途 Loop、Q と同時に操作確認する。

実機では iPhone SE3 Safari 縦横の操作、Master 交代、両 Deck の Key Lock ON/OFF、
Loop 中の再同期、再読み込み後の Grid / CUE / Hot Cue 復元と聴感を確認する。
