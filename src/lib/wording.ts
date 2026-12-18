/**
 * Eigene Formulierungen für die Abstufungen (Issue #51).
 * Stufen und Werte bleiben fest, nur der Text gehört dem Nutzer.
 * Ohne Einrichtung gelten die Standardtexte aus level.ts, auch bei leerem oder beschädigtem Speicher.
 */
import { LENSES, type Lens, type LensId } from './level';
import { loadJson, removeEntry, saveJson } from './storage';

export const WORDING_MAX_LENGTH = 50;
/** So viele Blickwinkel bleiben mindestens an. */
export const MIN_ACTIVE = 2;
const LEVELS = 4;

export type Texts = Record<LensId, string[]>;

export interface Wording {
  /** Pro Blickwinkel vier Texte in der Reihenfolge der Stufen. Leer heißt: Standardtext. */
  texts: Texts;
  /** Abgeschaltete Blickwinkel. Sie zählen in der Auswertung wie „Weiß nicht“. */
  off: LensId[];
}

export const emptyWording = (): Wording => ({
  texts: Object.fromEntries(LENSES.map((l) => [l.id, Array.from({ length: LEVELS }, () => '')])) as Texts,
  off: [],
});

/** Vorschläge pro Blickwinkel und Stufe. Der erste ist immer der Standardtext. */
export const SUGGESTIONS: Record<LensId, readonly (readonly string[])[]> = {
  koerper: [
    ['Er ist locker', 'Ich atme ruhig', 'Schultern und Kiefer sind weich'],
    ['Unruhig oder verspannt', 'Kiefer oder Schultern sind fest', 'Mein Magen ist eng', 'Ich kann nicht still sitzen'],
    ['Herz oder Atem rasen', 'Ich zittere', 'Mir ist heiß oder schwindelig', 'Meine Brust ist eng'],
    ['Taub, wie abgeschnitten', 'Ich spüre kaum etwas', 'Wie hinter Glas'],
  ],
  drang: [
    ['Ja, problemlos', 'Ich kann in Ruhe warten'],
    ['Ja, aber ungern', 'Warten fällt mir schwer', 'Ich greife immer wieder zum Handy'],
    ['Kaum', 'Ich muss sofort etwas tun', 'Ich will weg'],
    ['Nein', 'Ich halte es nicht aus', 'Ich handle, bevor ich denke'],
  ],
  gedanken: [
    ['Sie sind ruhig', 'Ich kann bei einer Sache bleiben'],
    ['Sie kreisen', 'Dieselben Gedanken kommen immer wieder', 'Ich male mir Schlimmes aus'],
    ['Sie rasen', 'Ich kann nicht abschalten', 'Alles gleichzeitig'],
    ['Nichts geht mehr', 'Leer im Kopf', 'Ich kann nicht denken'],
  ],
  verhalten: [
    ['Wie immer', 'Freundlich und gelassen'],
    ['Knapp', 'Ich werde kürzer angebunden', 'Ich sage weniger'],
    ['Gereizt', 'Ich werde laut oder scharf', 'Ich ziehe mich zurück'],
    ['Gar nicht', 'Ich schweige', 'Ich bin für niemanden erreichbar'],
  ],
};

/** Erklärung zu jedem Blickwinkel in der Einrichtung. */
export const LENS_HELP: Record<LensId, { title: string; purpose: string }> = {
  koerper: {
    title: 'Dein Körper',
    purpose: 'Atem, Herz, Muskeln, Magen: Woran merkst du körperlich, dass die Anspannung steigt? Such Zeichen, die du früh bemerkst.',
  },
  drang: {
    title: 'Dein Drang',
    purpose: 'Wie schwer fällt es dir, kurz zu warten, bevor du etwas tust oder sagst? Das lässt sich oft auch dann noch beantworten, wenn der Körper schwer zu lesen ist.',
  },
  gedanken: {
    title: 'Deine Gedanken',
    purpose: 'Wie laufen deine Gedanken: ruhig, kreisend, rasend? Das ist bei hoher Anspannung schwer zu beobachten. Wenn es dir so geht, kannst du diesen Blickwinkel unten abschalten.',
  },
  verhalten: {
    title: 'Dein Verhalten',
    purpose: 'Wie würdest du anderen gerade begegnen? Das merken oft andere zuerst. Denk dafür an eine Situation mit Menschen.',
  },
};

/** Die vier Stufen in der Reihenfolge der Antworten. */
export const LEVEL_HELP = [
  { title: 'Stufe 2 · Entspannt', short: 'Alles ist gut, du merkst kaum etwas.', hint: 'Wie ist es bei dir, wenn alles gut ist?' },
  { title: 'Stufe 5 · Spürbar', short: 'Du merkst es, steuerst aber noch.', hint: 'Woran merkst du, dass die Anspannung spürbar wird?' },
  { title: 'Stufe 8 · Kaum steuerbar', short: 'Es zieht dich mit.', hint: 'Denk an ein Mal, als es richtig viel war. Was hast du da gemerkt?' },
  { title: 'Stufe 9,5 · Abschalten', short: 'Nichts geht mehr, oder du spürst nichts mehr.', hint: 'Hier geht fast nichts mehr. Woran würdest du das merken?' },
] as const;

/** Taubheit lässt sich leicht mit Ruhe verwechseln, deshalb eine eigene Erklärung. */
export const NUMB_HELP =
  'Taubheit kann sich wie Ruhe anfühlen. Gemeint ist: Du spürst nichts mehr, weil alles zu viel ist, nicht weil du entspannt bist.';

export const defaultText = (lens: Lens, level: number): string => lens.options[level]!.text;

/** Der Text, der gerade gilt: eigener, sonst Standard. */
export function effectiveText(w: Wording, lens: Lens, level: number): string {
  return w.texts[lens.id][level]?.trim() || defaultText(lens, level);
}

/** Blickwinkel mit eingerichteten Texten. Werte und Reihenfolge bleiben unverändert. */
export function lensesFor(w: Wording): Lens[] {
  return LENSES.map((lens) => ({
    ...lens,
    options: lens.options.map((o, i) => ({ ...o, text: effectiveText(w, lens, i) })),
  }));
}

export const isOff = (w: Wording, id: LensId): boolean => w.off.includes(id);
export const activeCount = (w: Wording): number => LENSES.length - w.off.length;
/** Ein Blickwinkel lässt sich abschalten, solange mindestens zwei an bleiben. */
export const canSwitchOff = (w: Wording, id: LensId): boolean => isOff(w, id) || activeCount(w) > MIN_ACTIVE;

/** Schaltet einen Blickwinkel ab oder an und lässt dabei nie weniger als zwei an. */
export function toggleOff(w: Wording, id: LensId): LensId[] {
  if (isOff(w, id)) return w.off.filter((x) => x !== id);
  return canSwitchOff(w, id) ? LENSES.map((l) => l.id).filter((x) => x === id || w.off.includes(x)) : w.off;
}

/** Blickwinkel, in dem zwei Stufen denselben Text haben. Dann ließen sich die Antworten nicht mehr unterscheiden. */
export function duplicateIn(w: Wording): Lens | null {
  for (const lens of LENSES) {
    const texts = lens.options.map((_, i) => effectiveText(w, lens, i).toLocaleLowerCase('de-DE'));
    if (new Set(texts).size !== texts.length) return lens;
  }
  return null;
}

/** Was vom Standard abweicht. Was dem Standard gleicht, wird als leer gespeichert. */
function normalize(w: Wording): Wording {
  const result = emptyWording();
  for (const lens of LENSES) {
    lens.options.forEach((o, i) => {
      const text = (w.texts[lens.id][i] ?? '').trim().slice(0, WORDING_MAX_LENGTH);
      result.texts[lens.id][i] = text === o.text ? '' : text;
    });
  }
  result.off = LENSES.map((l) => l.id).filter((id) => w.off.includes(id));
  return result;
}

export const customCount = (w: Wording): number => LENSES.reduce((n, l) => n + w.texts[l.id].filter((t) => t.trim() !== '').length, 0);
export const hasWording = (w: Wording): boolean => customCount(w) > 0 || w.off.length > 0;

/** Liest die Einrichtung. Fehlt etwas oder ist es beschädigt, gilt der Standard. */
export function loadWording(): Wording {
  const w = emptyWording();
  const raw = loadJson('wording');
  if (!raw || typeof raw !== 'object') return w;
  const { texts, off } = raw as { texts?: unknown; off?: unknown };
  if (texts && typeof texts === 'object') {
    for (const lens of LENSES) {
      const list = (texts as Record<string, unknown>)[lens.id];
      if (!Array.isArray(list)) continue;
      for (let i = 0; i < LEVELS; i++) {
        const text: unknown = list[i];
        if (typeof text === 'string') w.texts[lens.id][i] = text.slice(0, WORDING_MAX_LENGTH);
      }
    }
  }
  if (Array.isArray(off)) {
    const ids = LENSES.map((l) => l.id).filter((id) => off.includes(id));
    // Zu viele abgeschaltete Blickwinkel gelten als beschädigt.
    if (LENSES.length - ids.length >= MIN_ACTIVE) w.off = ids;
  }
  return w;
}

/** Ohne Abweichung wird nichts gespeichert. */
export function saveWording(w: Wording): boolean {
  const clean = normalize(w);
  return hasWording(clean) ? saveJson('wording', clean) : removeEntry('wording');
}
