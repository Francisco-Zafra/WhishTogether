import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { refs } from '../firebase';
import { missingYearly } from '../logic/occasions';
import type { Occasion } from '../types';
import { ts } from './convert';

export interface OccasionInput {
  name: string;
  date: Date;
  yearly: boolean;
}

/** Devuelve el id al momento (también sin conexión) y la promesa de escritura. */
export function addOccasion(me: string, input: OccasionInput): { id: string; done: Promise<void> } {
  const ref = doc(refs.occasions());
  const done = setDoc(ref, {
    name: input.name.trim(),
    date: ts(input.date),
    yearly: input.yearly,
    createdBy: me,
    createdAt: serverTimestamp(),
  });
  return { id: ref.id, done };
}

export async function updateOccasion(id: string, input: OccasionInput): Promise<void> {
  await updateDoc(refs.occasion(id), { name: input.name.trim(), date: ts(input.date), yearly: input.yearly });
}

export async function deleteOccasion(id: string): Promise<void> {
  await deleteDoc(refs.occasion(id));
}

const inFlight = new Set<string>();

/** Crea (idempotente, id determinista) las ocasiones anuales del año siguiente que falten. */
export async function ensureYearlyOccasions(me: string, list: Occasion[]): Promise<void> {
  for (const o of missingYearly(list)) {
    if (inFlight.has(o.id)) continue;
    inFlight.add(o.id);
    try {
      const ref = refs.occasion(o.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, { name: o.name, date: ts(o.date), yearly: true, createdBy: me, createdAt: serverTimestamp() });
      }
    } catch (e) {
      console.warn('No se pudo crear la ocasión anual', o.id, e);
    } finally {
      inFlight.delete(o.id);
    }
  }
}
