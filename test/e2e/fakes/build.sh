#!/usr/bin/env bash
# bash test/e2e/fakes/build.sh OUT.apk   (ANDROID_HOME, JDK 17)
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); out=$(realpath -m "$1"); w=$(mktemp -d); T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); J=$(ls -d "$ANDROID_HOME"/platforms/android-3[45]/android.jar | sort -V | tail -1)
"$T/aapt2" link -o "$w/base.apk" -I "$J" --manifest "$here/AndroidManifest.xml"
mkdir "$w/c" "$w/d"; javac -encoding UTF-8 -source 17 -target 17 -classpath "$J" -d "$w/c" "$here"/src/*.java 2>&1 | grep -v warning || true
"$T/d8" --min-api 29 --lib "$J" --output "$w/d" $(find "$w/c" -name '*.class'); (cd "$w/d" && zip -q "$w/base.apk" classes.dex)
"$T/zipalign" -f 4 "$w/base.apk" "$w/a.apk"; [ -f "$w/k" ] || keytool -genkeypair -keystore "$w/k" -storepass android -keypass android -alias a -keyalg RSA -dname CN=fakes 2>/dev/null
"$T/apksigner" sign --ks "$w/k" --ks-pass pass:android --out "$out" "$w/a.apk"; echo "$out"
