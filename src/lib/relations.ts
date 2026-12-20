/**
 * Beziehungen zwischen Zeichen (Issue #55).
 * Manche Zeichen beschreiben dasselbe Symptom mit anderen Worten, andere sind verwandt.
 * Das Netz verhindert, dass dasselbe Symptom doppelt zählt, und ist die Grundlage für spätere gezielte Rückfragen.
 * Die Paare sind gesetzt, nicht gemessen, und fachlich nicht geprüft.
 */

/** 3: dasselbe Symptom in anderen Worten. 2: verwandt, überschneidet sich. */
export type Strength = 2 | 3;

const PAIRS: readonly (readonly [string, string, Strength])[] = [
  // Körper
  ['k-schwitzen', 'k-schweiss-kalt', 3],
  ['k-schwitzen', 'k-haende-feucht', 2],
  ['k-schwitzen', 'k-hitze', 2],
  ['k-schweiss-kalt', 'k-haende-kalt', 2],
  ['k-herz-rast', 'k-herzklopfen', 3],
  ['k-herz-rast', 'k-herz-hals', 3],
  ['k-herzklopfen', 'k-herz-hals', 3],
  ['k-atem-flach', 'k-atem-schnell', 3],
  ['k-atem-flach', 'k-atem-luft', 2],
  ['k-atem-schnell', 'k-atem-luft', 2],
  ['k-atem-luft', 'k-brust-eng', 2],
  ['k-brust-eng', 'k-brust-flimmern', 2],
  ['k-hals', 'k-hals-eng', 3],
  ['k-hals', 'k-trocken', 2],
  ['k-hals', 'v-weinen', 2],
  ['k-schultern', 'k-ruecken', 2],
  ['k-durchatmen', 'k-brust-eng', 2],
  ['k-kiefer', 'k-zaehne', 3],
  ['k-faeuste', 'k-zaehne', 2],
  ['k-magen', 'k-bauch', 3],
  ['k-magen', 'k-uebel', 2],
  ['k-bauch', 'k-uebel', 2],
  ['k-magen', 'k-durchfall', 2],
  ['k-kopf', 'k-kopfschmerz', 3],
  ['k-zittern', 'k-froesteln', 2],
  ['k-taub-gesicht', 'k-kribbeln', 2],
  ['k-schwindel', 'k-tunnel', 2],
  ['k-kaum', 'k-glas', 3],
  ['k-glas', 'g-ferngesteuert', 2],
  ['k-unruhe', 'v-laufen', 3],
  ['k-unruhe', 'v-klopfen', 2],
  ['k-unruhe', 'k-aufgedreht', 2],
  ['k-aufgedreht', 'g-einschlafen', 2],
  // Drang
  ['d-weg', 'd-verkriechen', 2],
  ['d-weg', 'd-raus', 2],
  ['d-weg', 'd-hinwerfen', 2],
  ['d-aushalten', 'd-schreien', 2],
  ['d-ruhe', 'd-verkriechen', 2],
  ['d-ruhe', 'v-zurueckziehen', 2],
  ['d-handy', 'd-ablenken', 2],
  ['d-ablenken', 'd-essen', 2],
  ['d-klaeren', 'd-etwas-tun', 2],
  ['d-etwas-tun', 'd-handeln', 2],
  ['d-warten', 'v-ungeduld', 3],
  ['d-essen', 'v-essen', 3],
  ['d-essen', 'v-kaffee', 2],
  // Gedanken
  ['g-kreisen', 'g-wieder', 3],
  ['g-kreisen', 'g-vergangenes', 2],
  ['g-kreisen', 'g-vorwuerfe', 2],
  ['g-kreisen', 'g-abschalten', 2],
  ['g-rasen', 'g-gleichzeitig', 3],
  ['g-rasen', 'g-abschalten', 2],
  ['g-morgen', 'g-schlimmes', 2],
  ['g-morgen', 'g-schlimmste', 2],
  ['g-schlimmes', 'g-schlimmste', 3],
  ['g-schlimmes', 'g-bedroht', 2],
  ['g-extreme', 'g-schlimmste', 2],
  ['g-kontrolle', 'd-handeln', 2],
  ['g-leer', 'g-nicht-denken', 3],
  ['g-leer', 'g-worte', 2],
  ['g-nicht-denken', 'g-konzentration', 2],
  ['g-konzentration', 'g-woanders', 2],
  ['g-konzentration', 'g-vergesse', 2],
  ['g-konzentration', 'v-zuhoeren', 2],
  ['g-woanders', 'v-zuhoeren', 2],
  ['g-aerger', 'g-wieder', 2],
  ['g-aerger', 'v-streit', 2],
  ['g-einschlafen', 'g-abschalten', 2],
  ['g-bilder', 'g-wieder', 2],
  // Verhalten
  ['v-knapp', 'v-gereizt', 2],
  ['v-gereizt', 'v-ungeduld', 2],
  ['v-gereizt', 'v-laut', 2],
  ['v-gereizt', 'v-streit', 2],
  ['v-laut', 'v-streit', 2],
  ['v-erstarren', 'v-gar-nicht', 2],
  ['v-erstarren', 'v-kaum-reden', 2],
  ['v-kaum-reden', 'v-zurueckziehen', 2],
  ['v-zurueckziehen', 'v-absagen', 2],
  ['v-zurueckziehen', 'v-unerreichbar', 2],
  ['v-aufschieben', 'v-absagen', 2],
  ['v-schnell', 'v-unterbrechen', 2],
  ['v-naegel', 'v-klopfen', 2],
  ['v-fehler', 'v-fallen', 2],
  ['v-fehler', 'g-konzentration', 2],
];

const key = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

const table = new Map<string, Strength>(PAIRS.map(([a, b, s]) => [key(a, b), s]));
const next = new Map<string, Map<string, Strength>>();
for (const [a, b, s] of PAIRS) {
  for (const [x, y] of [
    [a, b],
    [b, a],
  ] as const) {
    if (!next.has(x)) next.set(x, new Map());
    next.get(x)!.set(y, s);
  }
}

/** Wie nah zwei Zeichen beieinander liegen, oder `null`, wenn sie nichts miteinander zu tun haben. */
export const strength = (a: string, b: string): Strength | null => table.get(key(a, b)) ?? null;

/** Die Nachbarn eines Zeichens, die engsten zuerst. */
export const neighbors = (id: string): { id: string; strength: Strength }[] =>
  [...(next.get(id) ?? [])].map(([other, s]) => ({ id: other, strength: s })).sort((a, b) => b.strength - a.strength);

/** Alle Paare, für Tests. */
export const pairs = (): readonly (readonly [string, string, Strength])[] => PAIRS;
