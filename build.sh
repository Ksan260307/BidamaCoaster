#!/bin/bash
# スマホ用のAPKを作る。必要なもの：node_modules（three@0.170.0 と esbuild）、aapt dalvik-exchange zipalign apksigner libandroid-23-java と JDK
set -euo pipefail
cd "$(dirname "$0")"
SDK=${SDK:-/usr/lib/android-sdk/platforms/android-23/android.jar}; KEYDIR=${KEYDIR:-$HOME/.android-keys/bidama-coaster}; OUT=${OUT:-out}; V=$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' app/AndroidManifest.xml); NAME=bidama-coaster-$V.apk
B=$(mktemp -d /tmp/marble-apk.XXXXXX); mkdir -p "$B/assets" "$B/classes" "$OUT"
node_modules/.bin/esbuild src/boot.js --bundle --minify --format=iife --target=chrome64 --charset=utf8 --legal-comments=none --outfile="$B/assets/game.js" --log-level=warning
cp src/index.html app/licenses.txt "$B/assets/"
javac -nowarn --release 8 -encoding UTF-8 -cp "$SDK" -d "$B/classes" app/java/app/bidamacoaster/game/MainActivity.java 2>&1 | grep -v '^Note\|warning' || true
dalvik-exchange --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/classes"
aapt package -f -M app/AndroidManifest.xml -S app/res -A "$B/assets" -I "$SDK" -0 arsc -F "$B/raw.apk"
(cd "$B" && aapt add raw.apk classes.dex >/dev/null)
zipalign -f -p 4 "$B/raw.apk" "$B/aligned.apk"
if [ ! -f "$KEYDIR/marble.p12" ]; then
  mkdir -p "$KEYDIR"; [ -f "$KEYDIR/pass.txt" ] || (umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > "$KEYDIR/pass.txt")
  keytool -genkeypair -storetype PKCS12 -keystore "$KEYDIR/marble.p12" -storepass:file "$KEYDIR/pass.txt" -alias marble -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Bidama Coaster" 2>/dev/null
fi
apksigner sign --ks "$KEYDIR/marble.p12" --ks-type PKCS12 --ks-key-alias marble --ks-pass "file:$KEYDIR/pass.txt" --min-sdk-version 26 --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$OUT/$NAME" "$B/aligned.apk"
apksigner verify --min-sdk-version 26 "$OUT/$NAME"; echo "$OUT/$NAME $(stat -c %s "$OUT/$NAME")"
