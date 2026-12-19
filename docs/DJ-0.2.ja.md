# Jamstash DJ Mode 0.2 試用版

対象は tknr/Jamstash の feature/dj-mode、8e56976。白い四角の修正を含む 0.1 に追加するパッチ。0.1 のパッチを再適用する必要はない。

## 導入

ZIP を ~/Downloads/firefox/ に展開した例。変更が重複していないか git status を確認する。以下は現在の feature/dj-mode から試用ブランチを切る例。

```bash
cd ~/src/git/Jamstash
git status --short
git log -1 --oneline
git switch -c feature/dj-mode-0.2 feature/dj-mode
PATCH="$HOME/Downloads/firefox/Jamstash-DJ-0.2.patch"
git apply --check "$PATCH" && git apply "$PATCH"
node tools/dj-analysis-test.js
node tools/dj-queue-test.js
./build.sh
```

Node.js 18 以上で単体テストを実行できる。通常の Jamstash のビルド依存以外に追加パッケージは不要。dist は既存の Grunt で再生成する。ビルド後に以下を確認する。

```bash
test -s dist/player/dj-worker.js && echo 'Worker OK'
grep -l 'dj-wave' dist/styles/*.css
grep -l 'dj-worker.js' dist/scripts/*.js
```

dist 全体を公開する。現在の nginx 配置先へのコピー例として以下を示す。すでに公開先が dist へのリンクの場合はコピー不要。nginx の再起動や証明書の変更は不要。

```bash
sudo cp -a dist/. /etc/nginx/public/app/jamstash/
```

タブをすべて閉じて開き直し、ヘッダーの DJ を押す。ダイアログのタイトルが Jamstash / DJ 0.2 であることを確認する。既存データを保持するためサイトデータを消去しない。

## 選曲と BPM

- Jukebox Mode を無効にし、Queue から Load A または Load B を押す。再生用の音声要素と並行して解析専用に同じ曲を取得する。両側をロードした場合の解析は1曲ずつ処理する。
- Original BPM は原曲の値。既存の入力値、保存済みの値、API から取得済みの値を優先する。空欄の場合のみ解析結果が自動で入る。解析中の手入力も保護する。
- Detected は波形から推定した原曲 BPM。例えば 0.1 で試験用に 126 や 120 を入力した場合、その値は残る。推定結果を採用する場合は Use BPM を押す。Tap と手入力も引き続き利用できる。
- Now は Original BPM に再生速度を反映した表示。Sync は押した側を相手の現在のテンポに一度合わせる。拍位置の自動同期は行わない。Use BPM 後に必要ならもう一度 Sync を押す。
- Rescan は再取得と再解析。Cancel は待機中や実行中の解析を取り消す。ブラウザ内部で始まったデコードは終了まで待つ場合がある。再生と CUE は継続できる。

## 波形

- 全曲の音量を1,600区間のピークと実効値で表示する。白線は再生位置、C は CUE、1〜4 は Hot CUE。波形のクリックまたはタップで曲内の指定位置へ移動する。下のシークバーも使える。
- 波形は全曲を読み込んでから描画する。再生中の音量計や拡大波形とは異なり、曲全体の構成を確認できる。シーク精度は配信側にも依存する。
- 既存の IndexedDB の曲別データに波形、解析時の長さ、推定 BPM を追加する。新しい解析処理は音声本体や認証付きクエリを DB に保存しない。同じブラウザ、同じオリジン、同じユーザーで同じ曲をロードすると保存結果を再利用する。同じ曲 ID で音源を差し替えた際は Rescan を使う。

## 制限と切り分け

- 初回と Rescan では再生とは別に音源全体を取得する。帯域や端末メモリが不足する場合は Cancel。両方で同じ未解析曲を同時にロードすると2回取得する場合がある。ブラウザ側だけで処理し、外部解析サービスには送らない。
- 解析上限は曲長12分、取得量40 MiB、実行開始から120秒。デコード時には圧縮ファイルサイズより大きなメモリを使う。上限を超える曲も通常のストリーミング再生は可能。iPhone 実機のメモリ上限は未確認。
- 70〜180 BPM の一定テンポを想定する。8秒未満の曲や規則性の低い音では推定を見送る。倍・半分の誤判定、変拍子や生演奏、ブレイクの長い曲の誤差は Tap または手入力で補正する。
- Worker unavailable の場合は player/dj-worker.js が公開先に存在し JavaScript として配信されていること、CSP が同一オリジンの Worker を許可していることを確認する。
- Stream unavailable や Cannot analyse audio は認証、CORS、ブラウザのデコード対応、配信レスポンスを確認する。部分応答のみの配信は解析対象外。開発ツールの音源 URL には認証情報が含まれるため共有しない。

## テスト

単体テストは合成音源と疑似配信を使用する。ブラウザテストは既存の tools/dj-smoke.py を更新。Python の Playwright と対応ブラウザ、Bower の AngularJS が必要。

```bash
DJ_BROWSER=firefox python tools/dj-smoke.py
```

実機では次の順に確認する。

1. 未登録の曲を A に、手動 BPM と CUE が保存済みの曲を B にロードする。
2. 再生中に波形と Detected を確認。A の自動入力と B の保存値維持を確認する。
3. 波形の中央をクリックして曲の中間に移動し、Set CUE と Hot CUE を記録する。
4. Sync、Pitch、クロスフェーダーの動作を確認する。
5. ページを再読み込みして同じ曲をロードし、波形、BPM、CUE が復元されることを確認する。

未コミットで追加変更がない場合の取り消しは git apply -R --check "$PATCH" で確認してから git apply -R "$PATCH" を実行し、再ビルドして公開する。
