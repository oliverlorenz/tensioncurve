# tensioncurve

Eine App, die hilft, das eigene Level auf einer Anspannungsskala von 1 bis 10 zu finden. Sonst nichts.

Sie fragt nicht nach der Zahl. Sie zeigt Zeichen („Herz rast“, „Gedanken kreisen“, „Ich ziehe mich zurück“), der Nutzer tippt an, was gerade da ist, und die App leitet das Level daraus ab.

Die Zuordnung von Antworten zu Zahlen ist ein Entwurf und fachlich nicht geprüft. Die App stellt keine Diagnose und ersetzt keine Therapie.

Das Konzept steht in den [Issues](https://github.com/oliverlorenz/tensioncurve/issues). Sicherheitslücken bitte privat melden, siehe [SECURITY.md](SECURITY.md).

## Entwickeln

Voraussetzung: Node 24 oder neuer. Gebaut und getestet wird mit der Version aus `.nvmrc`, der aktuellen LTS. Ein monatlicher Lauf meldet, wenn sie veraltet ist.

```bash
npm install
npm run dev      # lokal starten
npm test         # Auswertung und Ablauf testen
npm run e2e      # Hauptwege im Browser, vorher einmal: npx playwright install chromium
npm run check    # Typen prüfen
npm run build    # fertige App nach dist/
npm run preview  # gebaute App ansehen, mit Offline-Speicher
```

| Datei | Inhalt |
|---|---|
| `src/lib/signs.ts` | Standardliste mit gut 100 Zeichen und ihren Gewichten |
| `src/lib/mysigns.ts` | eigene Liste: was der Nutzer kennt, eigene Zeichen, Einordnung, Gelerntes |
| `src/lib/level.ts` | Auswertung: von den Zeichen zum Level, dazu die Beschreibung der zehn Level |
| `src/lib/relations.ts` | Beziehungsnetz: welche Zeichen dasselbe Symptom oder Verwandtes beschreiben |
| `src/lib/moments.ts` | eigene Erlebnisse und Gegenprobe |
| `src/lib/person.ts` | Person zum Anrufen |
| `src/lib/storage.ts`, `stored.ts` | Speicher auf dem Gerät, Übersicht und „Alles löschen“ |
| `src/lib/review.ts` | Rückblick am nächsten Tag, nur Android |
| `src/lib/flow.ts` | Reihenfolge der Schritte: Zeichen wählen, Gegenprobe, Ergebnis |
| `src/lib/session.ts` | Verlauf einer Einschätzung: Zurück, Austausch, Korrektur und Lernen |
| `src/App.svelte` | Oberfläche |
| `src/lib/native.ts`, `signals.ts` | Anbindung an die Android-App |
| `src/sw.template.js` | Offline-Speicher |

`dist/` lässt sich auf jeden Webserver mit HTTPS legen. Ohne HTTPS gibt es keinen Offline-Speicher.

## Daten

Alle Einträge bleiben auf dem Gerät, unter dem Präfix `tensioncurve.` (Issue #8). Im Browser liegen sie im `localStorage`, in der Android-App in Capacitor Preferences, also in den SharedPreferences der App. „Alles löschen“ entfernt alles mit diesem Präfix.

Die Einträge sind nicht zusätzlich verschlüsselt. Das ist eine bewusste Entscheidung:

- Der Speicher von Android ist ab Werk verschlüsselt, und die SharedPreferences kann nur die App selbst lesen.
- Die App hat keine Berechtigung für das Internet und kann deshalb nichts senden.
- Einträge werden nicht in die Cloud gesichert, sie ziehen nur beim direkten Handywechsel mit um.
- Eine eigene Verschlüsselung bräuchte einen Schlüssel im Android Keystore. Der geht etwa bei einer Wiederherstellung verloren und mit ihm alle Einträge, ohne Gewinn gegen jemanden, der das entsperrte Handy in der Hand hat.

Sicherheitsprüfungen, die unverschlüsselte SharedPreferences anmerken, sind damit bekannt und beantwortet.

## Android

Die Android-App verpackt dieselbe Web-App mit Capacitor. Dazu kommt eine Kachel in den Schnelleinstellungen, die direkt die erste Frage öffnet.

```bash
npm run android  # Web-App bauen und in das Android-Projekt übernehmen
```

Danach `android/` in Android Studio öffnen. Ohne Android Studio: GitHub baut bei jedem Lauf die fertige App, herunterladbar unter „Artifacts“ als `anspannung-<Nummer>.apk`, ohne ZIP, mit `gh run download <Lauf> -n anspannung-<Nummer>.apk` direkt installierbar.

Signiert wird sie mit dem eigenen Schlüssel aus den Secrets `ANDROID_KEYSTORE` (Datei, base64) und `ANDROID_KEYSTORE_PASSWORD`, Alias `tensioncurve`. Fehlen die Secrets, nimmt GitHub einen Testschlüssel und warnt. Solche Apps lassen sich nicht über eine mit dem eigenen Schlüssel installieren und umgekehrt.

Abhängigkeiten hält Dependabot aktuell. Capacitor-Majors brauchen zusätzlich `npx cap migrate` und werden nie ohne grünen Emulator-Test gemergt.

Die App hat keine Berechtigung für das Internet und kann deshalb nichts senden. Einträge werden nicht in die Cloud gesichert. Ab Android 12 ziehen sie beim direkten Handywechsel mit um.

## Ausliefern

`main` ist durch ein Ruleset geschützt: nur über PRs und nur, wenn der Check „CI result“ grün ist. Angelegt wird es einmalig mit `scripts/setup-ruleset.sh`.

Jede Änderung auf `main` baut das Image `ghcr.io/oliverlorenz/tensioncurve:latest` für amd64 und arm64, dazu einen Tag mit der Version aus `package.json`, mit SBOM und Herkunftsnachweis. Veröffentlicht wird es erst, wenn der Container startet und Trivy keine hohen Lücken findet.

Auf dem Server:

1. [`deploy/compose.yaml`](deploy/compose.yaml) ablegen.
2. Solange das Repository privat ist, einmal anmelden. Nötig ist ein klassisches GitHub-Token, das nur `read:packages` darf:
   ```bash
   docker login ghcr.io -u oliverlorenz
   ```
3. Starten und später genauso aktualisieren:
   ```bash
   docker compose pull && docker compose up -d
   ```
4. Im Reverse-Proxy `tensioncurve.oliverlorenz.com` mit HTTPS auf `127.0.0.1:8080` leiten.

Der Container schreibt keine Zugriffe mit. Der Reverse-Proxy davor kann das trotzdem tun.

Während der Testphase bittet die App Suchmaschinen, sie nicht zu listen. Vor der Veröffentlichung die Zeile `X-Robots-Tag` in `deploy/headers.conf` entfernen.
