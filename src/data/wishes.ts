import { addDoc, deleteDoc, deleteField, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db, refs } from '../firebase';
import { orderAtEnd, rebalance } from '../logic/order';
import type { Wish } from '../types';
import { compact, ts } from './convert';

export interface WishInput {
  name: string;
  url?: string;
  imageUrl?: string;
  price?: number;
  occasionId?: string;
  notes?: string;
}

/** Deseo en mi lista (active) o sugerencia en la del otro (pending). */
export async function addWish(me: string, owner: string, input: WishInput, existingOrders: number[]): Promise<string> {
  const ref = await addDoc(refs.wishes(), {
    ...compact({ ...input }),
    owner,
    createdBy: me,
    status: owner === me ? 'active' : 'pending',
    currency: 'EUR',
    order: orderAtEnd(existingOrders),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateWish(wish: Wish, input: WishInput): Promise<void> {
  // Reescribimos los opcionales: vacío = borrar el campo.
  const data: Record<string, unknown> = { name: input.name, updatedAt: serverTimestamp() };
  for (const k of ['url', 'imageUrl', 'price', 'occasionId', 'notes'] as const) {
    const v = input[k];
    data[k] = v === undefined || v === '' ? deleteField() : v;
  }
  await updateDoc(refs.wish(wish.id), data);
}

export async function deleteWish(id: string): Promise<void> {
  await deleteDoc(refs.wish(id));
}

export async function acceptSuggestion(wish: Wish, ownerActiveOrders: number[]): Promise<void> {
  await updateDoc(refs.wish(wish.id), {
    status: 'active',
    order: orderAtEnd(ownerActiveOrders),
    updatedAt: serverTimestamp(),
  });
}

export async function setWishOrder(id: string, order: number): Promise<void> {
  await updateDoc(refs.wish(id), { order, updatedAt: serverTimestamp() });
}

/** Reparte de nuevo los `order` (solo cuando se agota la precisión). */
export async function rebalanceWishes(idsInOrder: string[]): Promise<void> {
  const values = rebalance(idsInOrder.length);
  const batch = writeBatch(db);
  idsInOrder.forEach((id, i) => batch.update(refs.wish(id), { order: values[i] }));
  await batch.commit();
}

/** Regalado: crea history/{id} (mismo id que el deseo) y borra el deseo en un batch. */
export async function markWishGiven(me: string, wish: Wish, deliveredAt: Date, occasionName?: string): Promise<void> {
  const batch = writeBatch(db);
  batch.set(refs.historyItem(wish.id), {
    ...compact({
      name: wish.name,
      url: wish.url,
      imageUrl: wish.imageUrl,
      price: wish.price,
      occasionId: wish.occasionId,
      occasionName,
    }),
    recipient: wish.owner,
    giver: me,
    deliveredAt: ts(deliveredAt),
    wasSurprise: false,
    createdAt: serverTimestamp(),
  });
  batch.delete(refs.wish(wish.id));
  await batch.commit();
}
