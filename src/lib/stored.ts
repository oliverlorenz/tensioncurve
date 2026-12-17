/** Was die App gespeichert hat, in Worten (Issue #8). */
import { MOMENTS, type Moments } from './moments';
import type { Person } from './person';
import type { Assessment } from './review';

const day = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

export function storedItems(moments: Moments, person: Person, assessments: readonly Assessment[] = []): string[] {
  const items: string[] = [];
  for (const m of MOMENTS) {
    const text = moments[m.id].trim();
    if (text) items.push(`${m.label}: ${text}`);
  }
  const contact = [person.name, person.phone].map((t) => t.trim()).filter(Boolean).join(', ');
  if (contact) items.push(`Zum Anrufen: ${contact}`);
  const first = assessments[0];
  if (first) items.push(`${assessments.length === 1 ? '1 Einschätzung' : `${assessments.length} Einschätzungen`} seit ${day.format(first.at)}`);
  return items;
}
