import { updateDoc } from 'firebase/firestore';
import { refs } from '../firebase';
import { ts } from './convert';

/** Lo único editable del histórico es la fecha de entrega. */
export async function updateDeliveredAt(id: string, date: Date): Promise<void> {
  await updateDoc(refs.historyItem(id), { deliveredAt: ts(date) });
}
