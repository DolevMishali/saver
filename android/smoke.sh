#!/usr/bin/env bash
# On an emulator: first screen, choosing a store asks to sign in, and a shared link reaches the app.
# It does not depend on the stores, which may refuse a data-centre address.
mkdir -p smoke
app=io.github.dolevmishali.saver
look() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml smoke/ui.xml >/dev/null 2>&1; }
until_seen() { for _ in $(seq 1 "$2"); do sleep 3; look; grep -qE "$1" smoke/ui.xml 2>/dev/null && return 0; done; return 1; }
words() { grep -o 'text="[^"]\{2,\}"' smoke/ui.xml | sort -u | head -40 | tr '\n' ' '; }
finish() {
  adb exec-out screencap -p > smoke/screen.png; adb logcat -d > smoke/logcat.txt
  crash=$(grep -A12 'FATAL EXCEPTION' smoke/logcat.txt | grep -A12 -m1 "$app" | head -8 | tr '\n' ' ')
  [ -n "$crash" ] && echo "::error::crash: $crash" && exit 1
  echo "::$1::$2 On screen: $(words)"; [ "$1" = notice ]; exit $?
}
adb install Saver.apk
adb shell am start -W -n $app/.MainActivity
until_seen 'ברוכים הבאים' 25 || finish error 'no welcome screen.'
tap() {
  look; set -- $(tr '>' '\n' < smoke/ui.xml | grep "$1" | grep -o 'bounds="[^"]*"' | tail -1 | grep -o '[0-9]\+' | tr '\n' ' ')
  adb shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2))
}
tap 'text="רמי לוי"'
until_seen 'דורשת התחברות' 20 || finish error 'choosing a store did not ask to sign in.'
adb exec-out screencap -p > smoke/login.png
tap 'לא עכשיו'
adb shell am start -W -a android.intent.action.SEND -t text/plain -n $app/.MainActivity --es android.intent.extra.TEXT 'https://www.10dakot.co.il/recipe/test/'
until_seen 'בחרו לפחות רשת' 15 || finish error 'shared link did not reach the app.'
finish notice 'App, sign-in question and share work.'
