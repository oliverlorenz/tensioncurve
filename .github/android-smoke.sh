#!/usr/bin/env bash
# Startet die Test-App im Emulator und prüft Start, Speicher und Kachel.
set -euo pipefail
PKG=com.oliverlorenz.tensioncurve
mkdir -p shots
shot() { adb exec-out screencap -p > "shots/$1.png"; }
dump() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true; adb exec-out cat /sdcard/ui.xml 2>/dev/null || true; }
fail() {
  echo "FEHLT: $1"; echo "Zu sehen war:"; dump | grep -oE '(text|content-desc)="[^"]+"' | sort -u | head -40
  adb shell dumpsys activity activities | grep -m1 ResumedActivity || true
  shot fehler; adb logcat -d -t 400 > shots/logcat.txt; exit 1
}
# warten, bis ein Text zu sehen ist
see() {
  for _ in $(seq 1 20); do
    d=$(dump)
    if grep -qF "$1" <<<"$d"; then echo "ok: $1"; return; fi
    # Der Pixel Launcher des Emulators meldet sich manchmal beim Start nicht. Das ist nicht die App.
    if grep -qF "isn't responding" <<<"$d"; then at=$(middle "Wait"); [ -n "$at" ] && adb shell input tap $at; fi
    sleep 2
  done
  fail "$1"
}
# Mitte des Elements, wenn es ganz im Bild liegt. Elemente am Rand sind abgeschnitten und flach.
middle() {
  dump | python3 -c '
import re,sys
text,h=sys.argv[1],int(sys.argv[2])
for n in re.findall(r"<node[^>]*>",sys.stdin.read()):
    if f"text=\"{text}\"" in n or f"content-desc=\"{text}\"" in n:
        a,b,c,d=map(int,re.search(r"bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"",n).groups())
        if d-b>20 and b>h*.04 and d<h*.985: print((a+c)//2,(b+d)//2); break' "$1" "$H"
}
tap() {
  for n in $(seq 1 14); do
    at=$(middle "$1")
    # Erst tippen, wenn das Element stillsteht. Sonst trifft der Tipp die Stelle,
    # an der es während des Scrollens nach oben gerade war (Issue #122).
    if [ -n "$at" ]; then
      sleep 0.5
      if [ "$(middle "$1")" = "$at" ]; then echo "tippe: $1 ($at)"; adb shell input tap $at; return; fi
      continue
    fi
    # Erst warten, dann nach unten scrollen.
    if [ "$n" -gt 4 ]; then adb shell input swipe $((W/2)) $((H*6/10)) $((W/2)) $((H*35/100)) 400; fi
    sleep 1
  done
  fail "$1"
}
read -r W H < <(adb shell wm size | tail -1 | grep -oE '[0-9]+x[0-9]+' | tr x ' ')
# Absturzhinweise anderer Apps dürfen den Test nicht verdecken.
adb shell settings put global hide_error_dialogs 1

# Veraltete WebView: Erklärung statt leerem Bildschirm
adb install -r /tmp/zu-alt.apk
adb shell am start -W -n $PKG/.MainActivity
see "Die App kann gerade nicht starten."; shot 0-veraltet
adb uninstall $PKG
# Release-Variante, wie sie auf Handys kommt
adb install -r /tmp/app.apk
if adb shell dumpsys package $PKG | grep -q android.permission.INTERNET; then fail "Keine Berechtigung für das Internet"; fi
echo "ok: keine Berechtigung für das Internet"
# Version aus package.json, der Code folgt aus ihr wie in android/app/build.gradle (Issue #78).
adb shell dumpsys package $PKG > shots/paket.txt
read -r version code < <(python3 -c '
import json,re
v=json.load(open("package.json"))["version"]
a,b,c=map(int,re.split(r"[.+-]",v)[:3])
print(v,a*1000000+b*10000+c*100)')
want="versionName=$version"
grep -q "$want" shots/paket.txt && grep -q "versionCode=$code " shots/paket.txt || fail "$want, versionCode=$code"
echo "ok: $want, versionCode=$code"
adb shell am start -W -n $PKG/.MainActivity
see "Was ist gerade da?"; shot 1-start
tap "Ich spüre gerade nichts"; tap "Fertig"; see "Sehr hoch angespannt"
adb shell input keyevent BACK; see "Was ist gerade da?"
tap "Fertig"; see "Sehr hoch angespannt"; shot 2-ergebnis
adb shell cmd statusbar add-tile $PKG/.StartTile; sleep 3
adb shell cmd statusbar click-tile $PKG/.StartTile
see "Was ist gerade da?"; shot 3-kachel

# Rückblick einschalten
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS
tap "Nichts davon, ich bin ruhig"; tap "Fertig"
tap "Einrichten"; tap "Momente und Anruf"; see "Denk an drei Momente"
tap "Rückblick per Mitteilung"; tap "Speichern"
tap "Schwitzen"; tap "Weiter"; tap "Weiter"; tap "Gedanken kreisen"; tap "Fertig, das reicht"
# Kein fremder Screen schiebt sich über das Ergebnis.
see "Am meisten zählt: Schwitzen."; sleep 3; see "Am meisten zählt: Schwitzen."; shot 4-mittel
# Zwei Tage vorstellen, Mitteilung antippen
adb shell input keyevent HOME
adb root; adb wait-for-device; sleep 3
adb shell settings put global auto_time 0
adb shell "date -u @$(( $(adb shell date +%s | tr -d '\r') + 172800 ))"
adb shell am broadcast -a android.intent.action.TIME_SET >/dev/null || true
for _ in $(seq 1 30); do if adb shell dumpsys notification --noredact | grep -q "Kurzer R"; then echo "ok: Mitteilung"; break; fi; sleep 3; done
# Nicht über tap: Beim Scrollen würde die Leiste zugehen.
for _ in $(seq 1 10); do
  adb shell cmd statusbar expand-notifications; sleep 3
  at=$(middle "Kurzer Rückblick")
  if [ -n "$at" ]; then shot 5-mitteilung; echo "tippe: Kurzer Rückblick ($at)"; adb shell input tap $at; break; fi
  adb shell cmd statusbar collapse; sleep 2
done
see "Passt das im Rückblick?"; shot 6-rueckblick
tap "Passt"; tap "Schwitzen"; see "Danke, das war alles."

# Eigene Zeichen einrichten, auch mit der Zurück-Geste
tap "Neu einschätzen"; tap "Einrichten"; tap "Meine Zeichen"; see "Die App fragt dich im Moment nicht nach einer Zahl."
tap "Los geht’s"; see "Im Körper"
adb shell input keyevent BACK; see "Die App fragt dich im Moment nicht nach einer Zahl."; shot 7-einrichten
tap "Später"; see "Momente und Anruf"

# Die Content-Security-Policy darf nichts blockieren, was die App braucht.
adb logcat -d > shots/logcat.txt
if grep -iE "content security policy|refused to" shots/logcat.txt | grep -iE "chromium|capacitor"; then fail "Keine Verstöße gegen die Content-Security-Policy"; fi
echo "ok: Content-Security-Policy"

# Mit 200 % Schrift bleiben Start und Ergebnis bedienbar (Issue #87).
# Zuletzt, weil danach jeder Tipp anders liegt. tap scrollt, bis der Knopf ganz im Bild ist.
adb shell settings put system font_scale 2.0
adb shell am force-stop $PKG
adb shell am start -W -n $PKG/.MainActivity
see "Was ist gerade da?"; shot 8-schrift-start
tap "Ich spüre gerade nichts"; tap "Fertig"; see "Sehr hoch angespannt"; shot 9-schrift-ergebnis
adb shell settings put system font_scale 1.0
