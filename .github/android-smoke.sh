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
  for _ in 1 2 3 4 5; do if dump | grep -qF "\"$1\""; then break; fi; sleep 2; done
  for _ in 1 2 3 4; do if dump | grep -qF "\"$1\""; then break; fi; adb shell input swipe 160 450 160 200 300; sleep 1; done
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

# Rückblick einschalten
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS
tap "Er ist locker"; tap "Ja, problemlos"; tap "Sie sind ruhig"; tap "Wie immer"
tap "Einrichten"; see "Denk an drei Momente"
tap "Rückblick per Mitteilung"; tap "Speichern"
tap "Unruhig oder verspannt"; tap "Ja, aber ungern"; tap "Sie kreisen"; tap "Knapp"
# Kein fremder Screen schiebt sich über das Ergebnis.
see "Deine Antworten passen gut zusammen."; sleep 3; see "Deine Antworten passen gut zusammen."; shot 4-mittel
# Zwei Tage vorstellen, Mitteilung antippen
adb shell input keyevent HOME
adb root; adb wait-for-device; sleep 3
adb shell settings put global auto_time 0
adb shell "date -u @$(( $(adb shell date +%s | tr -d '\r') + 172800 ))"
adb shell am broadcast -a android.intent.action.TIME_SET >/dev/null || true
for _ in $(seq 1 30); do if adb shell dumpsys notification --noredact | grep -q "Kurzer R"; then echo "ok: Mitteilung"; break; fi; sleep 3; done
adb shell cmd statusbar expand-notifications; sleep 2; shot 5-mitteilung
tap "Kurzer Rückblick"
see "Passt das im Rückblick?"; shot 6-rueckblick
tap "Passt"; tap "Gedanken"; see "Danke, das war alles."
