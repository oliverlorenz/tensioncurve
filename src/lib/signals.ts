/** Verbindung zwischen Android-App und Oberfläche, ohne dass die Web-App Capacitor lädt. */
export interface Handlers {
  /** Ein Schritt zurück. `false`, wenn es keinen gibt. */
  back(): boolean;
  /** Neue Einschätzung von vorn. */
  start(): void;
  /** Rückblick, geöffnet über die Mitteilung. */
  review(): void;
}

let handlers: Handlers | null = null;
/** Was ankam, bevor die Oberfläche bereit war, etwa beim Start über die Mitteilung. */
let waiting: 'start' | 'review' | null = null;

export function handle(h: Handlers): void {
  handlers = h;
  const name = waiting;
  waiting = null;
  if (name) queueMicrotask(() => h[name]());
}

const send = (name: 'start' | 'review') => () => {
  if (handlers) handlers[name]();
  else waiting = name;
};

export const signals: Handlers = { back: () => handlers?.back() ?? false, start: send('start'), review: send('review') };
