// Sorpresas e ideas privadas: el contenido vive en private/{yo}/items; el destinatario
// solo puede leer el teaser (destinatario, autor, ocasión y fecha prevista).
import { addDoc, deleteDoc, doc, serverTimestamp, writeBatch, deleteField } from 'firebase/firestore';
import { db, refs } from '../firebase';
import type { Surprise } from '../types';
import { compact, ts } from './convert';
import type { WishInput } from './wishes';

export interface SurpriseInput extends WishInput {
  expectedDate: Date;
}

function teaserData(me: string, recipient: string, input: SurpriseInput) {
  return compact({
    recipient,
    createdBy: me,
    occasionId: input.occasionId,
    expectedDate: ts(input.expectedDate),
    createdAt: serverTimestamp(),
  });
}

/** Crea la sorpresa y su teaser en un batch. Si viene de una idea, la borra en el mismo batch. */
export async function createSurprise(me: string, recipient: string, input: SurpriseInput, fromIdeaId?: string): Promise<string> {
  const batch = writeBatch(db);
  const teaserRef = doc(refs.teasers());
  const itemRef = doc(refs.privateItems(me));
  batch.set(teaserRef, teaserData(me, recipient, input));
  batch.set(itemRef, {
    ...compact({
      name: input.name,
      url: input.url,
      imageUrl: input.imageUrl,
      price: input.price,
      occasionId: input.occasionId,
      notes: input.notes,
    }),
    kind: 'surprise',
    recipient,
    teaserId: teaserRef.id,
    expectedDate: ts(input.expectedDate),
    createdAt: serverTimestamp(),
  });
  if (fromIdeaId) batch.delete(refs.privateItem(me, fromIdeaId));
  await batch.commit();
  return itemRef.id;
}

export async function updateSurprise(me: string, s: Surprise, input: SurpriseInput): Promise<void> {
  const batch = writeBatch(db);
  const data: Record<string, unknown> = { name: input.name, expectedDate: ts(input.expectedDate) };
  for (const k of ['url', 'imageUrl', 'price', 'occasionId', 'notes'] as const) {
    const v = input[k];
    data[k] = v === undefined || v === '' ? deleteField() : v;
  }
  batch.update(refs.privateItem(me, s.id), data);
  // El teaser se reescribe entero para que solo tenga los campos permitidos.
  batch.set(refs.teaser(s.teaserId), teaserData(me, s.recipient, input));
  await batch.commit();
}

export async function deleteSurprise(me: string, s: Surprise): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(refs.privateItem(me, s.id));
  if (s.teaserId) batch.delete(refs.teaser(s.teaserId));
  await batch.commit();
}

/** Regalado (sorpresa): histórico con contenido completo + borrar item privado + borrar teaser. */
export async function markSurpriseGiven(me: string, s: Surprise, deliveredAt: Date, occasionName?: string): Promise<void> {
  const batch = writeBatch(db);
  batch.set(refs.historyItem(s.id), {
    ...compact({
      name: s.name,
      url: s.url,
      imageUrl: s.imageUrl,
      price: s.price,
      occasionId: s.occasionId,
      occasionName,
    }),
    recipient: s.recipient,
    giver: me,
    deliveredAt: ts(deliveredAt),
    wasSurprise: true,
    createdAt: serverTimestamp(),
  });
  batch.delete(refs.privateItem(me, s.id));
  if (s.teaserId) batch.delete(refs.teaser(s.teaserId));
  await batch.commit();
}

export async function addIdea(me: string, recipient: string, text: string): Promise<void> {
  await addDoc(refs.privateItems(me), { kind: 'idea', recipient, text: text.trim(), createdAt: serverTimestamp() });
}

export async function deleteIdea(me: string, id: string): Promise<void> {
  await deleteDoc(refs.privateItem(me, id));
}
