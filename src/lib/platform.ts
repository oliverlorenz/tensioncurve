declare global {
  interface Window {
    /** Von der Android-App gesetzt. */
    Capacitor?: { isNativePlatform?: () => boolean };
  }
}

/** Läuft die Oberfläche in der Android-App statt im Browser? */
export const inApp = typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.() === true;
