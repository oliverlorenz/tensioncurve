# tensioncurve

Eine App, die hilft, das eigene Level auf einer Anspannungsskala von 1 bis 10 zu finden. Sonst nichts.

Sie fragt nicht nach der Zahl, sondern stellt vier kurze Fragen und leitet das Level daraus ab.

Die Zuordnung von Antworten zu Zahlen ist ein Entwurf und fachlich nicht geprüft. Die App stellt keine Diagnose und ersetzt keine Therapie.

Das Konzept steht in den [Issues](https://github.com/oliverlorenz/tensioncurve/issues).

## Entwickeln

Voraussetzung: Node 22 oder neuer.

```bash
npm install
npm run dev      # lokal starten
npm test         # Auswertung und Ablauf testen
npm run check    # Typen prüfen
npm run build    # fertige App nach dist/
npm run preview  # gebaute App ansehen, mit Offline-Speicher
```

| Datei | Inhalt |
|---|---|
| `src/lib/level.ts` | Fragen, Werte und Auswertung |
| `src/lib/moments.ts` | eigene Erlebnisse und Gegenprobe |
| `src/lib/person.ts` | Person zum Anrufen |
| `src/lib/storage.ts` | Speicher auf dem Gerät, „Alles löschen“ |
| `src/lib/flow.ts` | Reihenfolge der Schritte |
| `src/App.svelte` | Oberfläche |
| `src/sw.template.js` | Offline-Speicher |

`dist/` lässt sich auf jeden Webserver mit HTTPS legen. Ohne HTTPS gibt es keinen Offline-Speicher.
