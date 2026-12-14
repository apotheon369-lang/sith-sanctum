#!/usr/bin/env bash
# Build SITH SANCTUM APK on ARM Linux without aapt2.
# Needs: jdk17, python-pillow, ~/android-sdk/{android-34/android.jar, android-14/lib/d8.jar, android-14/lib/apksigner.jar}
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SDK="${SDK:-$HOME/android-sdk}"
ANDROID_JAR="$SDK/android-34/android.jar"
D8="$SDK/android-14/lib/d8.jar"
SIGNER="$SDK/android-14/lib/apksigner.jar"
B="$HERE/build"
KS="$HERE/sanctum.keystore"
OUT="$HERE/dist/SITH-SANCTUM.apk"

mkdir -p "$B/classes" "$B/stage" "$HERE/dist"
find "$B/classes" -name '*.class' -delete

echo "== javac"
javac -source 8 -target 8 -bootclasspath "$ANDROID_JAR" -Xlint:-options -encoding UTF-8 \
  -d "$B/classes" $(find "$HERE/app/java" -name '*.java')

echo "== d8"
java -cp "$D8" com.android.tools.r8.D8 --release --min-api 24 --lib "$ANDROID_JAR" \
  --output "$B/stage" $(find "$B/classes" -name '*.class')

echo "== manifest, resources, icon"
python3 "$HERE/tools/apkres.py" "$B/stage"

echo "== zip"
python3 "$HERE/tools/zipapk.py" "$B/unsigned.apk" "$B/stage" "$HERE/app/assets"

if [ ! -f "$KS" ]; then
  echo "== new signing key"
  keytool -genkeypair -keystore "$KS" -alias sanctum -keyalg RSA -keysize 2048 -validity 36500 \
    -storepass sanctum -keypass sanctum -dname "CN=SITH SANCTUM"
fi

echo "== sign"
java -jar "$SIGNER" sign --ks "$KS" --ks-key-alias sanctum --ks-pass pass:sanctum --key-pass pass:sanctum \
  --out "$OUT" "$B/unsigned.apk"
java -jar "$SIGNER" verify --verbose "$OUT" | head -6
ls -la "$OUT"
