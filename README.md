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
| `build_apk.py`・`web.sh`・`web.mjs` | Android 版とページを作る |
| `test/` | 試験 |
| `開発メモ.md` | しくみと、試験の使い方 |
| `THIRD_PARTY_LICENSES.md` | 使っているライブラリのライセンス |

## 作り直す

[Node.js](https://nodejs.org/) が要ります。

```powershell
npm install
npm run web
```

`out/marble-web.html` ができます。`docs/index.html` は、これを置いたものです。

### Android 版

ほかに、Python 3.11 以上、JDK 17 以上、Android SDK（build-tools と platforms）が要ります。場所は `ANDROID_HOME` と `JAVA_HOME` で教えます。

```powershell
npm run apk
```

`out/bidama-coaster-1.0.apk` ができます。署名鍵は、このリポジトリに入っていません。
はじめて作るときだけ `python build_apk.py --new-key` で鍵を作ります。置き場所は、リポジトリと同じドライブの `git/AndroidKeys/bidama-coaster` です（`APK_KEYS` で変えられます）。
鍵をなくすと、入れてあるアプリを新しい版にできません。違う鍵で作った前の版が入っているスマホでは、消してから入れます（保存も消えます）。

試験の使い方は `開発メモ.md` にあります。

## 分かっていること

- 急なカーブでは、玉がたまに飛び出します
