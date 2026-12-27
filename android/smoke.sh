#!/usr/bin/env bash
# On an emulator: first screen, then a shared recipe link that must reach the app and get an answer.
# Stores and recipe sites may refuse a data-centre address, so what they answered is reported, not judged.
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
adb install app-debug.apk
adb shell am start -W -n $app/.MainActivity
until_seen 'ברוכים הבאים' 25 || finish error 'no welcome screen.'
b=$(tr '>' '\n' < smoke/ui.xml | grep 'בואו נתחיל' | grep -o 'bounds="[^"]*"' | head -1 | grep -o '[0-9]\+' | tr '\n' ' ')
set -- $b
adb shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2))
until_seen 'מה קונים' 10 || finish error 'start button did nothing.'
adb shell am start -W -a android.intent.action.SEND -t text/plain -n $app/.MainActivity --es android.intent.extra.TEXT 'https://www.10dakot.co.il/recipe/%d7%9e%d7%a8%d7%a7-%d7%a9%d7%a2%d7%95%d7%a2%d7%99%d7%aa/'
until_seen 'הורידו את הסימון|לא הצלחתי לפתוח|לא מצאתי כאן' 40 || finish error 'shared recipe got no answer.'
finish notice 'App, share and bridge work.'
