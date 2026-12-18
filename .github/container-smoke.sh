#!/usr/bin/env bash
# Startet das Image wie auf dem Server und prüft Seite, Offline-Speicher und CSP (Issue #80).
# Aufruf: .github/container-smoke.sh <image>
set -euo pipefail
image="$1"
docker run -d --name app --read-only --tmpfs /tmp --cap-drop ALL -p 8080:8080 "$image"
trap 'status=$?; [ $status -ne 0 ] && docker logs app; docker rm -f app >/dev/null; exit $status' EXIT
curl --retry 10 --retry-all-errors --retry-delay 1 -fsS http://localhost:8080/ | grep -q '<title>Anspannung</title>'
curl -fsS http://localhost:8080/sw.js | grep -q 'tensioncurve-'
curl -fsSI http://localhost:8080/ | grep -i 'content-security-policy'
