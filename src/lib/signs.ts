/**
 * Zeichen der Anspannung (Issue #53).
 * Der Nutzer sieht nur den Wortlaut und die Gruppe. Das Gewicht ist die Einordnung der App im Hintergrund.
 * Alle Gewichte sind gesetzt, nicht gemessen, und fachlich nicht geprüft.
 */

export type GroupId = 'koerper' | 'drang' | 'gedanken' | 'verhalten';

export interface Group {
  id: GroupId;
  name: string;
  /** Erklärung in der Einrichtung. */
  intro: string;
}

export const GROUPS: readonly Group[] = [
  {
    id: 'koerper',
    name: 'Im Körper',
    intro: 'Atem, Herz, Muskeln, Magen: Was spürst du körperlich, wenn du ruhig bist und wenn die Anspannung steigt?',
  },
  {
    id: 'drang',
    name: 'Beim Drang',
    intro: 'Der Drang, etwas zu tun oder zu lassen: zu gehen, zu klären, dich abzulenken. Oder dass gerade nichts drängt.',
  },
  { id: 'gedanken', name: 'In den Gedanken', intro: 'Wie sich dein Denken verändert: still und klar, kreisend, schnell, leer.' },
  {
    id: 'verhalten',
    name: 'Im Verhalten',
    intro: 'Was andere an dir merken würden, in ruhigen Momenten und wenn du plötzlich etwas anders machst.',
  },
];

export interface Sign {
  id: string;
  text: string;
  group: GroupId;
  /** Wo auf der Skala (1 bis 10) das Zeichen typischerweise auftaucht. */
  weight: number;
  /** Gehört zur kurzen Auswahl vor der Einrichtung. */
  basic?: boolean;
  /**
   * Beschreibt Ruhe statt Anspannung (Issue #136). Zählt nicht als Gesellschaft für andere Zeichen,
   * sonst würde mehr Ruhe die Anspannung heben. Gewicht 1 heißt tief entspannt, 2 ruhig.
   */
  calm?: boolean;
}

/** Ab diesem Gewicht gilt ein Zeichen als sehr stark. Es lernt nicht und wird nie weggemittelt. */
export const EXTREME = 9.5;

/** Reihenfolge ist absichtlich nicht nach Gewicht, damit sie nichts verrät. */
export const SIGNS: readonly Sign[] = [
  // Körper
  { id: 'k-schultern', group: 'koerper', text: 'Verspannte Schultern oder Nacken', weight: 3, basic: true },
  { id: 'k-atem-ruhig', group: 'koerper', text: 'Mein Atem geht ruhig und tief', weight: 2, calm: true, basic: true },
  { id: 'k-herz-rast', group: 'koerper', text: 'Herz rast', weight: 7.5, basic: true },
  { id: 'k-kiefer', group: 'koerper', text: 'Fester Kiefer', weight: 3.5, basic: true },
  { id: 'k-schwindel', group: 'koerper', text: 'Schwindel', weight: 7 },
  { id: 'k-durchatmen', group: 'koerper', text: 'Ich atme öfter tief durch', weight: 3 },
  { id: 'k-brust-eng', group: 'koerper', text: 'Enge in der Brust', weight: 5.5, basic: true },
  { id: 'k-zaehne', group: 'koerper', text: 'Ich beiße die Zähne zusammen', weight: 4 },
  { id: 'k-brust-flimmern', group: 'koerper', text: 'Flimmern in der Brust', weight: 6, basic: true },
  { id: 'k-haende-feucht', group: 'koerper', text: 'Feuchte Hände', weight: 4 },
  { id: 'k-kaum', group: 'koerper', text: 'Ich spüre meinen Körper kaum', weight: 9.5 },
  { id: 'k-locker', group: 'koerper', text: 'Schultern und Kiefer sind locker', weight: 2, calm: true },
  { id: 'k-schwitzen', group: 'koerper', text: 'Schwitzen', weight: 5, basic: true },
  { id: 'k-atem-flach', group: 'koerper', text: 'Flache Atmung', weight: 5 },
  { id: 'k-magen', group: 'koerper', text: 'Verkrampfter Magen', weight: 5, basic: true },
  { id: 'k-schweiss-kalt', group: 'koerper', text: 'Kalter Schweiß', weight: 7.5 },
  { id: 'k-kopf', group: 'koerper', text: 'Druck im Kopf', weight: 4.5 },
  { id: 'k-atem-luft', group: 'koerper', text: 'Ich bekomme schlecht Luft', weight: 8 },
  { id: 'k-zittern', group: 'koerper', text: 'Zittern', weight: 6.5, basic: true },
  { id: 'k-hals', group: 'koerper', text: 'Kloß im Hals', weight: 5 },
  { id: 'k-herzklopfen', group: 'koerper', text: 'Herzklopfen', weight: 5.5 },
  { id: 'k-glas', group: 'koerper', text: 'Wie hinter Glas, alles weit weg', weight: 9.5 },
  { id: 'k-unruhe', group: 'koerper', text: 'Ich kann nicht still sitzen', weight: 5, basic: true },
  { id: 'k-schwer', group: 'koerper', text: 'Mein Körper fühlt sich warm und schwer an', weight: 1, calm: true },
  { id: 'k-bauch', group: 'koerper', text: 'Flaues Gefühl im Bauch', weight: 4 },
  { id: 'k-knie', group: 'koerper', text: 'Weiche Knie', weight: 7 },
  { id: 'k-faeuste', group: 'koerper', text: 'Ich balle die Fäuste', weight: 5.5 },
  { id: 'k-uebel', group: 'koerper', text: 'Übelkeit', weight: 6 },
  { id: 'k-hitze', group: 'koerper', text: 'Hitze im Gesicht', weight: 5 },
  { id: 'k-hals-eng', group: 'koerper', text: 'Der Hals ist wie zugeschnürt', weight: 6.5 },
  { id: 'k-kribbeln', group: 'koerper', text: 'Kribbeln in Händen oder Armen', weight: 6.5 },
  { id: 'k-taub-gesicht', group: 'koerper', text: 'Taubheit in Gesicht oder Händen', weight: 8.5 },
  { id: 'k-ruecken', group: 'koerper', text: 'Rücken schmerzt', weight: 3 },
  { id: 'k-atem-schnell', group: 'koerper', text: 'Schnelle Atmung', weight: 6.5 },
  { id: 'k-trocken', group: 'koerper', text: 'Trockener Mund', weight: 4.5 },
  { id: 'k-tunnel', group: 'koerper', text: 'Tunnelblick oder Ohrensausen', weight: 8 },
  { id: 'k-wohl', group: 'koerper', text: 'Ich fühle mich wohl in meinem Körper', weight: 1, calm: true },
  { id: 'k-herz-hals', group: 'koerper', text: 'Ich spüre mein Herz im Hals', weight: 7 },
  { id: 'k-haende-kalt', group: 'koerper', text: 'Kalte Hände oder Füße', weight: 4.5 },
  { id: 'k-aufgedreht', group: 'koerper', text: 'Erschöpft und trotzdem aufgedreht', weight: 5 },
  { id: 'k-durchfall', group: 'koerper', text: 'Drang zur Toilette', weight: 6 },
  { id: 'k-kopfschmerz', group: 'koerper', text: 'Kopfschmerzen', weight: 4.5 },
  { id: 'k-froesteln', group: 'koerper', text: 'Frösteln oder Gänsehaut', weight: 5 },

  // Drang
  { id: 'd-warten', group: 'drang', text: 'Warten fällt mir schwer', weight: 4.5, basic: true },
  { id: 'd-weg', group: 'drang', text: 'Ich will weg', weight: 6.5, basic: true },
  { id: 'd-handy', group: 'drang', text: 'Ich greife immer wieder zum Handy', weight: 3.5 },
  { id: 'd-warten-gut', group: 'drang', text: 'Ich kann gut warten', weight: 2, calm: true, basic: true },
  { id: 'd-aushalten', group: 'drang', text: 'Ich halte es kaum noch aus', weight: 8.5, basic: true },
  { id: 'd-essen', group: 'drang', text: 'Ich will essen, trinken oder rauchen', weight: 4 },
  { id: 'd-schreien', group: 'drang', text: 'Ich will schreien', weight: 7.5 },
  { id: 'd-ruhe', group: 'drang', text: 'Ich will meine Ruhe', weight: 4 },
  { id: 'd-raus', group: 'drang', text: 'Ich will kurz raus an die Luft', weight: 3.5 },
  { id: 'd-klaeren', group: 'drang', text: 'Ich muss sofort etwas klären', weight: 6, basic: true },
  { id: 'd-nichts-muss', group: 'drang', text: 'Nichts muss gerade sein', weight: 1, calm: true },
  { id: 'd-nicht-allein', group: 'drang', text: 'Ich will nicht allein sein', weight: 5.5 },
  { id: 'd-handeln', group: 'drang', text: 'Ich handle, bevor ich denke', weight: 8 },
  { id: 'd-verkriechen', group: 'drang', text: 'Ich will mich verkriechen', weight: 6 },
  { id: 'd-lust', group: 'drang', text: 'Ich habe Lust, etwas anzufangen', weight: 2, calm: true },
  { id: 'd-etwas-tun', group: 'drang', text: 'Ich muss etwas tun, weiß aber nicht was', weight: 5.5 },
  { id: 'd-hinwerfen', group: 'drang', text: 'Ich will alles hinwerfen', weight: 6.5 },
  { id: 'd-bleiben', group: 'drang', text: 'Ich bin gern, wo ich gerade bin', weight: 1, calm: true },
  { id: 'd-ablenken', group: 'drang', text: 'Ich will mich um jeden Preis ablenken', weight: 6.5 },

  // Gedanken
  { id: 'g-kreisen', group: 'gedanken', text: 'Gedanken kreisen', weight: 5, basic: true },
  { id: 'g-rasen', group: 'gedanken', text: 'Gedanken rasen', weight: 7.5, basic: true },
  { id: 'g-morgen', group: 'gedanken', text: 'Ich sorge mich um morgen', weight: 4 },
  { id: 'g-bei-der-sache', group: 'gedanken', text: 'Ich kann bei einer Sache bleiben', weight: 2, calm: true, basic: true },
  { id: 'g-schlimmes', group: 'gedanken', text: 'Ich male mir Schlimmes aus', weight: 6, basic: true },
  { id: 'g-leer', group: 'gedanken', text: 'Leer im Kopf', weight: 9 },
  { id: 'g-wieder', group: 'gedanken', text: 'Dieselben Gedanken kommen immer wieder', weight: 5 },
  { id: 'g-bedroht', group: 'gedanken', text: 'Ich fühle mich bedroht', weight: 7.5 },
  { id: 'g-hintergrund', group: 'gedanken', text: 'Etwas beschäftigt mich im Hintergrund', weight: 3 },
  { id: 'g-woanders', group: 'gedanken', text: 'Ich bin mit den Gedanken woanders', weight: 4 },
  { id: 'g-nicht-denken', group: 'gedanken', text: 'Ich kann nicht mehr denken', weight: 9.5 },
  { id: 'g-still', group: 'gedanken', text: 'Meine Gedanken sind still', weight: 1, calm: true },
  { id: 'g-vergangenes', group: 'gedanken', text: 'Ich grüble über Vergangenes', weight: 4.5 },
  { id: 'g-abschalten', group: 'gedanken', text: 'Ich kann nicht abschalten', weight: 6, basic: true },
  { id: 'g-konzentration', group: 'gedanken', text: 'Ich kann mich schlecht konzentrieren', weight: 4 },
  { id: 'g-gleichzeitig', group: 'gedanken', text: 'Alles gleichzeitig im Kopf', weight: 7 },
  { id: 'g-vorwuerfe', group: 'gedanken', text: 'Ich mache mir Vorwürfe', weight: 5 },
  { id: 'g-neugierig', group: 'gedanken', text: 'Ich bin neugierig', weight: 2, calm: true },
  { id: 'g-worte', group: 'gedanken', text: 'Ich finde keine Worte', weight: 7 },
  { id: 'g-aerger', group: 'gedanken', text: 'Ich ärgere mich immer wieder über dasselbe', weight: 5.5 },
  { id: 'g-extreme', group: 'gedanken', text: 'Ich denke in Extremen: nie, immer, alles', weight: 6 },
  { id: 'g-vergesse', group: 'gedanken', text: 'Ich vergesse Dinge', weight: 4.5 },
  { id: 'g-kontrolle', group: 'gedanken', text: 'Ich habe Angst, die Kontrolle zu verlieren', weight: 8 },
  { id: 'g-gelassen', group: 'gedanken', text: 'Ich sehe dem, was kommt, gelassen entgegen', weight: 2, calm: true },
  { id: 'g-schlimmste', group: 'gedanken', text: 'Ich erwarte das Schlimmste', weight: 6.5 },
  { id: 'g-ferngesteuert', group: 'gedanken', text: 'Ich bin wie ferngesteuert', weight: 8.5 },
  { id: 'g-entscheiden', group: 'gedanken', text: 'Ich kann mich nicht entscheiden', weight: 5.5 },
  { id: 'g-einschlafen', group: 'gedanken', text: 'Ich kann schlecht einschlafen', weight: 5 },
  { id: 'g-bilder', group: 'gedanken', text: 'Bilder oder Erinnerungen drängen sich auf', weight: 6.5 },

  // Verhalten
  { id: 'v-knapp', group: 'verhalten', text: 'Ich antworte knapp', weight: 4.5, basic: true },
  { id: 'v-laut', group: 'verhalten', text: 'Ich werde laut oder scharf', weight: 7.5, basic: true },
  { id: 'v-seufzen', group: 'verhalten', text: 'Ich seufze viel', weight: 3 },
  { id: 'v-lachen', group: 'verhalten', text: 'Ich lache entspannt', weight: 2, calm: true, basic: true },
  { id: 'v-erstarren', group: 'verhalten', text: 'Ich erstarre', weight: 8.5, basic: true },
  { id: 'v-ungeduld', group: 'verhalten', text: 'Ich bin ungeduldig', weight: 4.5, basic: true },
  { id: 'v-gereizt', group: 'verhalten', text: 'Ich bin gereizt', weight: 6, basic: true },
  { id: 'v-nesteln', group: 'verhalten', text: 'Ich spiele mit Dingen in der Hand herum', weight: 3.5 },
  { id: 'v-unterbrechen', group: 'verhalten', text: 'Ich unterbreche andere', weight: 5 },
  { id: 'v-gar-nicht', group: 'verhalten', text: 'Ich reagiere gar nicht mehr', weight: 9.5 },
  { id: 'v-zuhoeren-gern', group: 'verhalten', text: 'Ich höre gern und geduldig zu', weight: 2, calm: true },
  { id: 'v-zuhoeren', group: 'verhalten', text: 'Ich höre nicht richtig zu', weight: 5 },
  { id: 'v-weinen', group: 'verhalten', text: 'Ich weine', weight: 6.5 },
  { id: 'v-nervoes', group: 'verhalten', text: 'Ich lache nervös', weight: 4 },
  { id: 'v-unerreichbar', group: 'verhalten', text: 'Ich bin für niemanden erreichbar', weight: 8 },
  { id: 'v-langsam', group: 'verhalten', text: 'Ich bewege mich langsam und ohne Eile', weight: 1, calm: true },
  { id: 'v-schnell', group: 'verhalten', text: 'Ich rede schnell oder viel', weight: 5.5 },
  { id: 'v-kaum-reden', group: 'verhalten', text: 'Ich rede kaum noch', weight: 6.5 },
  { id: 'v-zurueckziehen', group: 'verhalten', text: 'Ich ziehe mich zurück', weight: 6 },
  { id: 'v-streit', group: 'verhalten', text: 'Ich streite wegen Kleinigkeiten', weight: 6.5 },
  { id: 'v-absagen', group: 'verhalten', text: 'Ich sage Treffen ab', weight: 5 },
  { id: 'v-aufschieben', group: 'verhalten', text: 'Ich schiebe Dinge auf', weight: 3.5 },
  { id: 'v-geniessen', group: 'verhalten', text: 'Ich genieße gerade etwas', weight: 1, calm: true },
  { id: 'v-fehler', group: 'verhalten', text: 'Mir passieren Fehler, die mir sonst nicht passieren', weight: 5.5 },
  { id: 'v-kontrollieren', group: 'verhalten', text: 'Ich kontrolliere alles doppelt', weight: 5 },
  { id: 'v-fallen', group: 'verhalten', text: 'Mir fällt etwas aus der Hand', weight: 5.5 },
  { id: 'v-laufen', group: 'verhalten', text: 'Ich laufe hin und her', weight: 5.5 },
  { id: 'v-klopfen', group: 'verhalten', text: 'Ich wippe oder klopfe mit den Fingern', weight: 4 },
  { id: 'v-naegel', group: 'verhalten', text: 'Ich kaue an den Nägeln', weight: 4 },
  { id: 'v-essen', group: 'verhalten', text: 'Ich esse mehr oder weniger als sonst', weight: 4.5 },
  { id: 'v-kaffee', group: 'verhalten', text: 'Ich trinke mehr Kaffee als sonst', weight: 4.5 },
];

/** Gibt es immer, auch ohne Einrichtung: Nichts anzutippen kann ruhig oder taub heißen. */
export const NOTHING: Sign = { id: 'nichts', group: 'koerper', text: 'Ich spüre gerade nichts', weight: EXTREME };
export const CALM_TEXT = 'Nichts davon, ich bin ruhig';

/** Ruhige Zeichen bekommen keine eigene Einordnung „Früh“ bis „Am Limit“, die gilt nur für Anspannung (Issue #136). */
export const isCalm = (id: string): boolean => SIGNS.some((s) => s.id === id && s.calm === true);

export const signById = (id: string): Sign | undefined => (id === NOTHING.id ? NOTHING : SIGNS.find((s) => s.id === id));
