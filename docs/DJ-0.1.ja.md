# Jamstash DJ Mode 0.1 試用版

## 適用と動作

現行 tknr/Jamstash のレスポンシブ版 master 用。ZIP はリポジトリの外に展開する。
以下は展開先を ~/Downloads とした例。作業中の変更と重なる場合は中止し、競合を確認する。

```bash
cd ~/src/git/Jamstash
git status --short
git switch -c feature/dj-mode
git apply --check ~/Downloads/Jamstash-DJ-0.1.patch && git apply ~/Downloads/Jamstash-DJ-0.1.patch
./build.sh
```

ビルド成功後に dist/ を公開する。従来の配信先を残して別ポートで試せる。更新が反映されない場合は該当サイトを開いた全タブを閉じ、開き直す。
パッチだけを戻す場合は、適用後の対象ファイルに別の編集がない状態で git apply -R --check と git apply -R を同じパッチに対して実行し再ビルドする。

1. Jukebox Mode をオフにし、Queue に2曲以上追加。ヘッダーの DJ で通常再生が一時停止する。DJ の曲リストは開いた時点の Queue。追加は Exit DJ で戻って行う。終了時は両方停止し、通常再生の再開は手動。
2. A と B の曲を選んでそれぞれ Load。再生中の差し替えには Pause が必要。音量を下げてから Play。画面幅740px以下では縦並び。下部の A–B は等電力クロスフェーダー。Level は各デッキ、Master は全体。中央では各信号が約0.707倍になる。同じ音源の重なりによる過大出力に注意。
3. 原曲 BPM は手入力、API の bpm がある場合は初期値に利用。再生しながら拍ごとに Tap すると直近最大8拍間の平均から速度補正して算出。Sync は押した側を相手の現在の BPM に一度合わせる。A が126、B が120なら B の Sync で +5%。範囲外なら ±6/8/10/16% を切り替える。Bend は押している間 ±2 ポイント、Reset は基準速度に戻す。Key lock は対応ブラウザで音程を維持。拍の位置は手動で合わせる。自動解析・連続同期は対象外。
4. シークして Set CUE で位置を記録。再生中に CUE を押すとその位置へ戻って停止。停止中は押している間だけ試聴し、離すと戻る。押したまま Play で再生継続。これはマスター出力に流れる。ヘッドホン用の独立出力はない。1〜4 は空なら現在位置を記録、設定済みならそこから再生。Clear → 番号で消去。
5. BPM と CUE は IndexedDB の jamstash-dj に保存。キーはストリームのオリジン、パス、ユーザー名、曲 ID。認証クエリは保存しない。ブラウザ、プロファイル、HTTP/HTTPS、ポートを変えると別保存。従来の Jamstash の接続設定やキューの保存仕様は変えない。

## Ubuntu と Firefox での LAN 内 HTTPS

Caddy の内部 CA がサーバー証明書を発行・更新する構成。例では固定 LAN IP 192.168.11.2、空きポート 8443、同じサーバー上の Airsonic が http://127.0.0.1:4040/rest/ で応答する前提。docs/Caddyfile.dj の IP は2箇所変更する。Airsonic が /airsonic/rest/ にある場合は handle /rest/* 内の reverse_proxy の直前に次の行を追加する。

```caddyfile
rewrite * /airsonic{uri}
```

Jamstash の Server 欄はどちらも https://192.168.11.2:8443 とし、/rest や /airsonic は付けない。Protocol は json。API と音源の両方を同一オリジンに集約できる。HTTP の既存設定は自動移行されない。HTTPS で接続し直し、曲を選び直す。M3U8 の出力設定も新しいオリジンで確認する。

### 新規 Caddy サーバーでの例

既存の Web サーバーが 80/443 を使用中なら、パッケージ導入時の既定サイトと競合することがある。既存 Caddy があれば下記の設定ファイル置換を行わず、サイトブロックを既存設定に統合する。先頭のグローバル設定は他サイトにも影響する。既存環境では HTTP リダイレクトの待受ポートにも注意。

```bash
sudo ss -ltnp
sudo apt update
sudo apt install caddy
sudo install -d -m 755 /srv/jamstash-dj
sudo cp -R dist/. /srv/jamstash-dj/
sudo -u caddy test -r /srv/jamstash-dj/index.html
sudo caddy validate --config docs/Caddyfile.dj --adapter caddyfile
sudo cp -an /etc/caddy/Caddyfile /etc/caddy/Caddyfile.before-dj
sudo install -m 644 docs/Caddyfile.dj /etc/caddy/Caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
sudo systemctl status caddy --no-pager
```

ファイアウォールは実際の LAN または必要な端末からのみ TCP 8443 を許可する。ルーターで外部公開しない。Airsonic は可能ならループバックに限定。別ホストで HTTP 接続するとその区間は平文になる。従来の REST URL に認証クエリがあるため、プロキシ・Airsonic のログや開発ツールの URL を共有しない。サンプルにはアクセスログ出力を設けていないが、障害ログや上流のログも確認する。

### Firefox に登録

Ubuntu の systemd 版 Caddy の一般的な保存場所を示す。127.0.0.1 や別名で開くと IP 証明書と一致しない。

```bash
CA=/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt
sudo cat "$CA" > "$HOME/jamstash-root.crt"
openssl x509 -in "$HOME/jamstash-root.crt" -noout -fingerprint -sha256
curl --cacert "$HOME/jamstash-root.crt" -I https://192.168.11.2:8443/
```

Firefox が別端末なら SSH/SCP 等で jamstash-root.crt だけをコピーし、信頼できる経路で SHA-256 指紋を照合する。root.key や秘密鍵を外へ出さない。Firefox の設定 → プライバシーとセキュリティ → 証明書を表示 → 認証局証明書 → インポート。Web サイトの識別を信頼する項目を選ぶ。Firefox Snap ならダウンロードフォルダーなど読み取り可能な場所に置く。Firefox 内の登録だけなら OS 全体の信頼設定を変更する必要はない。この CA は他サイトにも証明書を発行できるため秘密鍵を保護し、廃止時は Firefox から信頼を削除する。iPhone で同じ HTTPS を使う場合は端末側でも CA のインストールと信頼設定が必要。

### 切り分け

- 証明書警告が出たら例外登録で進めず、接続 IP、CA 指紋、端末時刻を確認。
- Firefox 開発ツールで window.isSecureContext が true、REST が同じ HTTPS ホスト・ポートで応答し、2本の stream.view が再生されることを確認。異なるオリジンの音源は Web Audio 用の CORS 許可が必要。通常再生や JSONP の成功だけでは判定できない。
- シークや CUE が遅い場合は Range リクエストに対する 206 と Content-Range の有無を確認。トランスコードを避け、まずブラウザで再生できる MP3 原音で試す。ストリーミングのため瞬時の頭出しは保証されない。iPhone SE3 は前面表示で両デッキの Play を個別にタップしてテストする。
- 既存構成に戻す場合は Caddy の設定バックアップを復元して検証後に reload する。不要なファイアウォール許可と CA の信頼も取り消す。

## テスト

リポジトリのルートで Bower 導入後に実行。テストは AngularJS に DJ ディレクティブを読み込む単体ページを一時作成する。合成 WAV と Web Audio のアナライザーを使い、両デッキの信号、フェーダー両端、Sync、CUE、再読み込み、画面幅を検査する。実 Airsonic や通常プレイヤーとの統合は別途確認する。

```bash
python3 -m venv /tmp/jamstash-dj-venv
source /tmp/jamstash-dj-venv/bin/activate
pip install playwright
python -m playwright install firefox
DJ_BROWSER=firefox python tools/dj-smoke.py
```

Playwright の Firefox は配布版 Firefox と異なる。実機では通常再生 → DJ → Exit DJ → 通常再生、M3U8 出力、iPhone 縦横と CUE の長押しも確認する。

参考資料

- https://caddyserver.com/docs/running
- https://caddyserver.com/docs/automatic-https
- https://caddyserver.com/docs/caddyfile/directives/reverse_proxy
- https://support.mozilla.org/en-US/kb/setting-certificate-authorities-firefox
