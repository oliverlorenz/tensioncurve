#!/usr/bin/env bash
# Startet die Test-App im Emulator und prüft Start, Speicher und Kachel.
set -euo pipefail
PKG=com.oliverlorenz.tensioncurve
mkdir -p shots
shot() { adb exec-out screencap -p > "shots/$1.png"; }
dump() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true; adb exec-out cat /sdcard/ui.xml 2>/dev/null || true; }
# warten, bis ein Text zu sehen ist
see() {
  for _ in $(seq 1 30); do if dump | grep -qF "$1"; then echo "ok: $1"; return; fi; sleep 2; done
  echo "FEHLT: $1"; shot fehler; dump > shots/fehler.xml; adb logcat -d -t 400 > shots/logcat.txt; exit 1
}
tap() {
  see "$1"
  read -r x y < <(dump | python3 -c '
import re,sys
t=sys.argv[1]
for n in re.findall(r"<node[^>]*>",sys.stdin.read()):
    if (f"text=\"{t}\"" in n or f"content-desc=\"{t}\"" in n):
        a,b,c,d=map(int,re.search(r"bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"",n).groups()); print((a+c)//2,(b+d)//2); break' "$1")
  adb shell input tap "$x" "$y"
}
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n $PKG/.MainActivity
see "Was macht dein Körper?"; shot 1-start
tap "Taub, wie abgeschnitten"; see "Kannst du gerade kurz abwarten?"
adb shell input keyevent BACK; see "Was macht dein Körper?"
tap "Taub, wie abgeschnitten"; tap "Nein"; see "Sehr hoch angespannt"; shot 2-ergebnis
adb shell cmd statusbar add-tile $PKG/.StartTile; sleep 3
adb shell cmd statusbar click-tile $PKG/.StartTile
see "Was macht dein Körper?"; shot 3-kachel
