/** Was die App gespeichert hat, in Worten (Issue #8). */
import { MOMENTS, type Moments } from './moments';
import type { Person } from './person';

export function storedItems(moments: Moments, person: Person): string[] {
  const items: string[] = [];
  for (const m of MOMENTS) {
    const text = moments[m.id].trim();
    if (text) items.push(`${m.label}: ${text}`);
  }
  const contact = [person.name, person.phone].map((t) => t.trim()).filter(Boolean).join(', ');
  if (contact) items.push(`Zum Anrufen: ${contact}`);
  return items;
}
