# Bauen auf der Plattform des Rechners, das Ergebnis ist für alle gleich.
# Muss zu .nvmrc passen, CI prüft das (Issue #65).
ARG NODE_VERSION=26
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Läuft ohne Root-Rechte auf Port 8080.
# mainline statt stable: Das stable-Image wird seltener neu gebaut und hatte ein nginx mit behobenen
# kritischen Lücken. Alpine-Pakete hinken in beiden hinterher, daher das Upgrade (Issue #80).
FROM nginxinc/nginx-unprivileged:mainline-alpine
USER root
RUN apk upgrade --no-cache
USER 101
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/headers.conf /etc/nginx/headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
