# ビー玉コースター

指でなぞるとレールができ、ビー玉を転がして遊ぶ 3D ゲームです。ビー玉の目線でも走れます。スマホ・iPad・PC のブラウザで動きます。
Claude Duet で作りました（版 1.0）。

## 遊び方

1. **なぞる** — なぞったところがレールになります。先っぽの輪から描くと続きに、途中から描くと分かれ道になります
2. **仕掛け** — 宙返りやジャンプなど 8 種類を、レールの上まで運んではなします
3. **ころがす** — ビー玉目線・追いかけ・全体の 3 つの見方があり、走っている間に玉を足せます

- サンプルのコースが 16 個あります
- 作ったコースは、名前をつけて保存できます

## 動かす

`docs` をそのまま Web ページとして開きます。外部との通信はありません。

```powershell
python -m http.server 5310 --bind 127.0.0.1 --directory docs
```

<http://127.0.0.1:5310/> を開きます。コースはブラウザの中（localStorage）に保存されるので、ポートやブラウザを変えると別の保存になります。

## 中身

| 場所 | 中身 |
| --- | --- |
| `docs/index.html` | できあがったページ。プログラムと three.js を 1 つにまとめ、圧縮したもの |
| `src/` | ゲーム本体のソース。ページと Android 版で同じものを使う |
| `app/` | Android 版（WebView でゲームを開く）とアイコン |
| `build.sh`・`web.sh`・`web.mjs` | Android 版とページを作る |
| `test/` | 試験 |
| `開発メモ.md` | しくみと、試験の使い方 |
| `THIRD_PARTY_LICENSES.md` | 使っているライブラリのライセンス |

## 作り直す

bash で動かします（Windows なら WSL か Git Bash）。Node.js が要ります。

```bash
npm install
npm run web                      # out/marble-web.html ができる
cp out/marble-web.html docs/index.html
```

Android 版は、Ubuntu（WSL でもよい）で作ります。

```bash
sudo apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java openjdk-21-jdk-headless
KEYDIR=<署名鍵のフォルダ> npm run apk    # out/bidama-coaster-1.0.apk ができる
```

署名鍵は、このリポジトリに入っていません。`KEYDIR`（指定しなければ `~/.android-keys/bidama-coaster`）に鍵がないと、新しい鍵を作って署名します。
新しい鍵で作った APK は、前の鍵で入れたアプリに上書きできません。

試験の使い方は `開発メモ.md` にあります。

## 分かっていること

- 急なカーブでは、玉がたまに飛び出します
