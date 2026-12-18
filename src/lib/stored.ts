/** Was die App gespeichert hat, in Worten (Issue #8). */
import { MOMENTS, type Moments } from './moments';
import type { Person } from './person';
import { LENSES } from './level';
import type { Assessment } from './review';
import { customCount, type Wording } from './wording';

const day = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

export function storedItems(moments: Moments, person: Person, assessments: readonly Assessment[] = [], wording?: Wording): string[] {
  const items: string[] = [];
  for (const m of MOMENTS) {
    const text = moments[m.id].trim();
    if (text) items.push(`${m.label}: ${text}`);
  }
  const contact = [person.name, person.phone].map((t) => t.trim()).filter(Boolean).join(', ');
  if (contact) items.push(`Zum Anrufen: ${contact}`);
  if (wording) {
    const n = customCount(wording);
    if (n) items.push(n === 1 ? 'Eine eigene Formulierung für die Stufen' : `${n} eigene Formulierungen für die Stufen`);
    const off = LENSES.filter((l) => wording.off.includes(l.id)).map((l) => l.name);
    if (off.length) items.push(`Nicht verwendet: ${off.join(', ')}`);
  }
  const first = assessments[0];
  if (first) items.push(`${assessments.length === 1 ? '1 Einschätzung' : `${assessments.length} Einschätzungen`} seit ${day.format(first.at)}`);
  return items;
}
