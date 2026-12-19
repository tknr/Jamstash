# 通常プレイヤー：コンパクトメニュー

対象: DJ Mode 0.2.11 と Playlist Audio API 適用済みの Jamstash。
DJ の音声処理、BPM 解析、波形、Worklet、下部プレイヤーは変更しません。

## 操作

- 画面左上の **Menu ▾ / Menu ▴** を押して、共通ナビゲーションと
  検索・プレイリスト操作ツールバーをまとめて開閉します。
- Browse / Queue / DJ、下部プレイヤーは従来どおり操作できます
  （Settings 画面で Browse を表示しない既存の仕様は維持）。
- 折りたたみ時はロゴ、Library / Archive / Settings のアイコンと
  route-toolbar のみが非表示になります。進捗・エラーダイアログや
  プレイヤーは折りたたみの対象外です。
- 検索入力や選択状態を破棄せず、曲の再生を中断する処理もありません。
- 開閉の選択を localStorage の `jamstash.topMenuOpen` に記録します。
  保存できないブラウザーでもそのページ内では操作できます。
  未選択時は幅 767px 以下、または幅 1024px 以下かつ高さ 500px 以下で
  折りたたみ、その他の画面では展開します。画面回転にも追従します。
  手動選択後は画面回転やルート移動・再読み込みで開閉状態を上書きしません。

## テスト

```bash
node tools/compact-menu-test.js
# 従来の install_webkit.sh で作った Python 環境を利用
./env/bin/python tools/compact-menu-smoke.py --browser webkit
# Firefox の Playwright バイナリが未導入の場合のみ
./env/bin/python -m playwright install firefox
./env/bin/python tools/compact-menu-smoke.py --browser firefox
./build.sh
```

画面テストは実際の app/index.html のヘッダー、Library ツールバー、
Mobile.css、Style.css と AppController を使用します。Airsonic 接続、選曲データ、
プレイヤーはテスト用の代替であり、実音声再生のテストではありません。
1366×768、375×667、667×375、320×568 で検証し、開閉時の一覧高、
検索入力と選択・プレイヤー要素保持、キーボード操作、ルート切り替え、
表示設定の再読み込みおよびストレージ拒否時を確認します。
固定表示の Add to Playlist サブメニューが Menu ボタンに重なっても
クリック・タップで閉じられること、およびモーダルが優先されることを確認します。

## 実機確認

iPhone SE3 Safari、PC Firefox で:

1. 左上 Menu を開き、検索・設定・Playlist Actions にアクセスできること。
2. 音声再生中にメニューを閉じ、再生が中断しないこと。
3. Browse / Queue / DJ が折りたたみ時も操作できること。
4. Menu を開き直して検索入力、曲の選択が保持されること。
5. 縦横回転・DJ の出入り・再読み込み後も手動選択が維持されること。
6. Export / Download audio ダイアログと通常の再生操作を再確認すること。

開閉の初期状態を再テストする場合は、開発者コンソールで
`localStorage.removeItem('jamstash.topMenuOpen')` を実行して再読み込みします。
