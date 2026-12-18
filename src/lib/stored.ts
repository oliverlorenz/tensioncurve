/** Was die App gespeichert hat, in Worten (Issue #8). */
import { MOMENTS, type Moments } from './moments';
import type { Person } from './person';
import { counts, isSetUp, type Mine } from './mysigns';
import type { Assessment } from './review';

const day = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

export function storedItems(moments: Moments, person: Person, assessments: readonly Assessment[] = [], mine?: Mine): string[] {
  const items: string[] = [];
  for (const m of MOMENTS) {
    const text = moments[m.id].trim();
    if (text) items.push(`${m.label}: ${text}`);
  }
  const contact = [person.name, person.phone]
    .map((t) => t.trim())
    .filter(Boolean)
    .join(', ');
  if (contact) items.push(`Zum Anrufen: ${contact}`);
  if (mine && (isSetUp(mine) || Object.keys(mine.learned).length || Object.keys(mine.used).length)) {
    const { known, own } = counts(mine);
    if (isSetUp(mine)) items.push(`Meine Zeichen: ${known}${own ? `, davon ${own} eigene` : ''}`);
    const rated = Object.keys(mine.timing).length;
    if (rated) items.push(`Von dir eingeordnet: ${rated === 1 ? '1 Zeichen' : `${rated} Zeichen`}`);
    const used = Object.keys(mine.used).length;
    if (used) items.push(`Wie oft gewählt, für die Sortierung: ${used === 1 ? '1 Zeichen' : `${used} Zeichen`}`);
    const learned = Object.keys(mine.learned).length;
    if (learned) items.push(`Aus dem Rückblick gelernt: ${learned === 1 ? '1 Zeichen' : `${learned} Zeichen`}`);
  }
  const first = assessments[0];
  if (first)
    items.push(`${assessments.length === 1 ? '1 Einschätzung' : `${assessments.length} Einschätzungen`} seit ${day.format(first.at)}`);
  return items;
}
