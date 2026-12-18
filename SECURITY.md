# Sicherheit

## Lücke melden

Bitte Sicherheitslücken nicht als öffentliches Issue melden, sondern privat über
[„Report a vulnerability“](https://github.com/oliverlorenz/tensioncurve/security/advisories/new).
Eine erste Antwort kommt in der Regel innerhalb einer Woche.

## Was hier zählt

Die App hat keinen Server und keine Konten. Die Android-App hat keine Berechtigung für das Internet,
die Web-App lädt nach dem ersten Aufruf nichts nach. Alle Einträge bleiben auf dem Gerät.

Relevant sind deshalb vor allem:

- Wege, auf denen Einträge das Gerät verlassen (Sicherung, Logs, andere Apps, Benachrichtigungen)
- Lücken in der Content-Security-Policy oder im Container-Image der Web-App
- Abhängigkeiten mit bekannten Lücken, die in der ausgelieferten App landen

Unterstützt wird nur der aktuelle Stand von `main`.
