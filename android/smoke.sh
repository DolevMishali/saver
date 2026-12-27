#!/usr/bin/env bash
# Opens the app on an emulator and waits for the sign-in card. It appears only after the store's real site answered through the bridge.
mkdir -p smoke
adb install app-debug.apk
adb shell am start -W -n io.github.dolevmishali.saver/.MainActivity
for i in $(seq 1 30); do
  sleep 4
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml smoke/ui.xml >/dev/null 2>&1
  grep -q 'קודם נכנסים לחשבון' smoke/ui.xml 2>/dev/null && ok=1 && break
done
adb exec-out screencap -p > smoke/screen.png
adb logcat -d > smoke/logcat.txt
grep -A15 'FATAL EXCEPTION' smoke/logcat.txt | head -20
if [ -n "$ok" ]; then echo "::notice::sign-in card shown after about $((i*4))s"; exit 0; fi
echo "::error::no sign-in card. On screen: $(grep -o 'text="[^"]\{2,\}"' smoke/ui.xml | head -12 | tr '\n' ' ')"
exit 1
