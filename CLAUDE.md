# tensioncurve

Svelte-5-App (Vite, TypeScript), als Web-App im Container und als Android-App über Capacitor.

## Arbeitsweise

- Jede Änderung beginnt mit einem Issue. Branch von `dev`, PR nach `dev`, Release-PR `dev` → `main`.
- Kommentare erklären das Warum, nicht das Was. Wo eine Entscheidung aus einem Issue kommt, steht die Nummer dabei, z. B. `(Issue #29)`.
- Kommentare und alle Texte der Oberfläche sind Deutsch. Issues und Code-Bezeichner dürfen Englisch sein.
- Minimal ändern, keine neuen Abstraktionen ohne Grund.

## Prüfen

```bash
npm run check   # svelte-check
npm test        # vitest
npm run build
```

## Emulator-Test

`.github/android-smoke.sh` startet die App im Emulator und prüft Start, Speicher und Kachel. In CI läuft es im Job `android`.
Lokal: Emulator starten (API 35, `pixel_6`). Das Skript erwartet `/tmp/app.apk` (Release) und `/tmp/zu-alt.apk`
(App, der jede WebView zu alt ist). Wie beide gebaut werden, steht im Job `android` in `.github/workflows/ci.yml`. Dann

```bash
./.github/android-smoke.sh
```

Bildschirmfotos landen in `shots/`.
