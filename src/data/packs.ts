import { deleteField, doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db, refs } from '../firebase';
import { commonOccasion, ordersAfterSeparate, packSummary } from '../logic/packs';
import { commonRoom } from '../logic/home';
import type { Wish } from '../types';
import { compact, ts } from './convert';

/**
 * Junta deseos sueltos en un pack nuevo. El pack ocupa el puesto del mejor de ellos y las
 * piezas conservan su `order` (que pasa a ser su orden dentro del pack). `owner`: yo o la casa.
 */
export async function createPack(me: string, owner: string, name: string, pieces: Wish[]): Promise<string> {
  const batch = writeBatch(db);
  const packRef = doc(refs.wishes());
  batch.set(packRef, {
    ...compact({ occasionId: commonOccasion(pieces), room: commonRoom(pieces) }),
    owner,
    createdBy: me,
    status: 'active',
    kind: 'pack',
    name,
    currency: 'EUR',
    order: Math.min(...pieces.map((p) => p.order)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  for (const p of pieces) batch.update(refs.wish(p.id), { packId: packRef.id, updatedAt: serverTimestamp() });
  await batch.commit();
  return packRef.id;
}

/** Mete deseos sueltos al final de un pack que ya existe. */
export async function addToPack(pack: Wish, current: Wish[], add: Wish[]): Promise<void> {
  const batch = writeBatch(db);
  let last = current.length ? Math.max(...current.map((p) => p.order)) : 0;
  for (const w of add) {
    last += 1024;
    batch.update(refs.wish(w.id), { packId: pack.id, order: last, updatedAt: serverTimestamp() });
  }
  await batch.commit();
}

export async function updatePack(pack: Wish, name: string, occasionId?: string, room?: string): Promise<void> {
  await updateDoc(refs.wish(pack.id), {
    name,
    occasionId: occasionId || deleteField(),
    // La habitación solo existe en casa.
    ...(pack.room !== undefined || room ? { room: room || deleteField() } : {}),
    updatedAt: serverTimestamp(),
  });
}

/** Saca una pieza del pack y la deja justo después de él en la lista. */
export async function removeFromPack(piece: Wish, pack: Wish, nextOrder: number | undefined): Promise<void> {
  const [, order] = ordersAfterSeparate(pack.order, nextOrder, 2);
  await updateDoc(refs.wish(piece.id), { packId: deleteField(), order, updatedAt: serverTimestamp() });
}

/** Deshace el pack: las piezas vuelven a la lista en su sitio, en el mismo orden. */
export async function separatePack(pack: Wish, pieces: Wish[], nextOrder: number | undefined): Promise<void> {
  const batch = writeBatch(db);
  const orders = ordersAfterSeparate(pack.order, nextOrder, Math.max(1, pieces.length));
  pieces.forEach((p, i) => {
    batch.update(refs.wish(p.id), { packId: deleteField(), order: orders[i], updatedAt: serverTimestamp() });
  });
  batch.delete(refs.wish(pack.id));
  await batch.commit();
}

/**
 * Regalado (pack): una entrada de histórico para el pack (mismo id) y otra por pieza (mismo id
 * que cada deseo, con packId), y se borran el pack y sus piezas, todo en un batch.
 */
export async function markPackGiven(
  me: string, pack: Wish, pieces: Wish[], deliveredAt: Date, occasionName?: string, from?: string,
): Promise<void> {
  const batch = writeBatch(db);
  const sum = packSummary(pieces);
  const when = ts(deliveredAt);
  batch.set(refs.historyItem(pack.id), {
    ...compact({
      name: pack.name,
      imageUrl: sum.images[0],
      price: sum.price,
      occasionId: pack.occasionId,
      occasionName,
      from,
    }),
    recipient: pack.owner,
    giver: me,
    deliveredAt: when,
    wasSurprise: false,
    pieceCount: pieces.length,
    createdAt: serverTimestamp(),
  });
  pieces.forEach((p, i) => {
    batch.set(refs.historyItem(p.id), {
      ...compact({ name: p.name, url: p.url, imageUrl: p.imageUrl, price: p.price }),
      recipient: pack.owner,
      giver: me,
      deliveredAt: when,
      wasSurprise: false,
      packId: pack.id,
      pieceIndex: i,
      createdAt: serverTimestamp(),
    });
    batch.delete(refs.wish(p.id));
  });
  batch.delete(refs.wish(pack.id));
  await batch.commit();
}

/** Borra el pack y todas sus piezas. */
export async function deletePack(pack: Wish, pieces: Wish[]): Promise<void> {
  const batch = writeBatch(db);
  for (const p of pieces) batch.delete(refs.wish(p.id));
  batch.delete(refs.wish(pack.id));
  await batch.commit();
}
