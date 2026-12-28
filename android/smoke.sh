#!/usr/bin/env bash
# On an emulator: the app opens straight on the list, a guest gets both stores without signing in, and a shared link reaches the app.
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
until_seen 'מה צריך לקנות' 25 || finish error 'no list screen.'
tap() {
  # several nodes can carry the same text (a label and its container); tap the smallest one
  look; set -- $(python3 - "$1" <<'PY'
import re, sys
want = sys.argv[1].removeprefix('text=').strip('"')
best = None
for node in open('smoke/ui.xml', encoding='utf-8').read().split('>'):
    text = re.search(r'text="([^"]*)"', node)
    bounds = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node)
    if not bounds or not text or want not in text.group(1):
        continue
    x1, y1, x2, y2 = map(int, bounds.groups())
    area = (x2 - x1) * (y2 - y1)
    if area > 0 and (best is None or area < best[0]):
        best = (area, (x1 + x2) // 2, (y1 + y2) // 2)
print(best[1], best[2]) if best else sys.exit(1)
PY
  ) && adb shell input tap "$1" "$2"
}
tap 'אבוקדו' || finish error 'no quick-add button.'
# both store cards show up even when the stores refuse this address
until_seen 'השוואת מחירים' 20 || finish error 'adding a product did not show the stores.'
for shop in 'שופרסל' 'רמי לוי'; do grep -q "$shop" smoke/ui.xml || finish error "missing store: $shop."; done
grep -qE 'נכנסים פעם אחת|כניסה באתר' smoke/ui.xml && finish error 'a guest was asked to sign in before filling.'
adb exec-out screencap -p > smoke/guest.png
adb shell am start -W -a android.intent.action.SEND -t text/plain -n $app/.MainActivity --es android.intent.extra.TEXT 'https://www.10dakot.co.il/recipe/test/'
until_seen 'יש מתכון' 15 || finish error 'shared link did not reach the app.'
finish notice 'App, guest list and share work.'
