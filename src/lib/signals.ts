/** Verbindung zwischen Android-App und Oberfläche, ohne dass die Web-App Capacitor lädt. */
export interface Handlers {
  /** Ein Schritt zurück. `false`, wenn es keinen gibt. */
  back(): boolean;
  /** Neue Einschätzung von vorn. */
  start(): void;
}

let handlers: Handlers | null = null;
export const handle = (h: Handlers): void => void (handlers = h);
export const signals: Handlers = {
  back: () => handlers?.back() ?? false,
  start: () => handlers?.start(),
};
