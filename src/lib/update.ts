/**
 * Neue Version der Web-App (Issue #88). Der Service Worker meldet sie, die Oberfläche zeigt einen Hinweis.
 * Die Meldung kann kommen, bevor die Oberfläche bereit ist.
 */
type Apply = () => void;

let pending: Apply | null = null;
let listener: ((apply: Apply) => void) | null = null;

export function announceUpdate(apply: Apply): void {
  pending = apply;
  listener?.(apply);
}

export function onUpdate(l: (apply: Apply) => void): void {
  listener = l;
  if (pending) l(pending);
}
