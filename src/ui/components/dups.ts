import type { DupSource } from '../../logic/duplicates';
import { history, surprises, wishes } from '../../state/store';

/**
 * Fuentes para comparar una sorpresa para `recipient`: sus deseos (activos y pendientes),
 * mis otras sorpresas para esa persona y el histórico de lo que ha recibido.
 * Todo esto ya está en el cliente de quien prepara la sorpresa; nunca se escribe en Firestore.
 */
export function dupSourcesFor(recipient: string, excludeSurpriseId?: string): DupSource[] {
  const out: DupSource[] = [];
  for (const w of wishes.value) {
    if (w.owner === recipient) out.push({ id: w.id, kind: 'wish', name: w.name, url: w.url });
  }
  for (const s of surprises.value) {
    if (s.recipient === recipient && s.id !== excludeSurpriseId) out.push({ id: s.id, kind: 'surprise', name: s.name, url: s.url });
  }
  for (const h of history.value) {
    if (h.recipient === recipient) {
      out.push({ id: h.id, kind: 'history', name: h.name, url: h.url, year: h.deliveredAt.getFullYear() });
    }
  }
  return out;
}
