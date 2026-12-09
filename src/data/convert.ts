import { Timestamp, type DocumentData } from 'firebase/firestore';
import type { Ficha, HistoryItem, Idea, Occasion, PrivateItem, Surprise, Teaser, UserProfile, Wish } from '../types';

export const toDate = (v: unknown): Date | undefined =>
  v instanceof Timestamp ? v.toDate() : v instanceof Date ? v : undefined;

export const ts = (d: Date) => Timestamp.fromDate(d);

export const emptyFicha = (): Ficha => ({
  sizes: { ropa: '', calzado: '', anillo: '' },
  colors: [],
  brands: [],
  dontWant: [],
  alreadyHave: [],
});

export function userFrom(uid: string, d: DocumentData): UserProfile {
  const f = d.ficha ?? {};
  return {
    uid,
    name: d.name ?? 'Sin nombre',
    avatar: d.avatar ?? { kind: 'initial' },
    quote: d.quote || undefined,
    accent: d.accent ?? '#C24A36',
    ambiente: d.ambiente ?? 'limpio',
    background: d.background ?? 'liso',
    backgroundImage: d.backgroundImage || undefined,
    titleFont: d.titleFont ?? 'redondeada',
    defaultView: d.defaultView ?? 'list',
    ficha: {
      sizes: { ropa: '', calzado: '', anillo: '', ...(f.sizes ?? {}) },
      colors: f.colors ?? [],
      brands: f.brands ?? [],
      dontWant: f.dontWant ?? [],
      alreadyHave: f.alreadyHave ?? [],
      updatedAt: toDate(f.updatedAt),
    },
  };
}

export function wishFrom(id: string, d: DocumentData): Wish {
  return {
    id,
    owner: d.owner,
    createdBy: d.createdBy,
    status: d.status,
    name: d.name ?? '',
    url: d.url || undefined,
    imageUrl: d.imageUrl || undefined,
    price: typeof d.price === 'number' ? d.price : undefined,
    currency: 'EUR',
    occasionId: d.occasionId || undefined,
    notes: d.notes || undefined,
    order: typeof d.order === 'number' ? d.order : 0,
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
  };
}

export function occasionFrom(id: string, d: DocumentData): Occasion {
  return { id, name: d.name ?? '', date: toDate(d.date) ?? new Date(), yearly: !!d.yearly, createdBy: d.createdBy };
}

export function teaserFrom(id: string, d: DocumentData): Teaser {
  return {
    id,
    recipient: d.recipient,
    createdBy: d.createdBy,
    occasionId: d.occasionId || undefined,
    expectedDate: toDate(d.expectedDate) ?? new Date(),
  };
}

export function privateFrom(id: string, d: DocumentData): PrivateItem {
  if (d.kind === 'idea') {
    return { id, kind: 'idea', recipient: d.recipient, text: d.text ?? '', createdAt: toDate(d.createdAt) } as Idea;
  }
  return {
    id,
    kind: 'surprise',
    recipient: d.recipient,
    name: d.name ?? '',
    url: d.url || undefined,
    imageUrl: d.imageUrl || undefined,
    price: typeof d.price === 'number' ? d.price : undefined,
    occasionId: d.occasionId || undefined,
    notes: d.notes || undefined,
    teaserId: d.teaserId,
    expectedDate: toDate(d.expectedDate),
    createdAt: toDate(d.createdAt),
  } as Surprise;
}

export function historyFrom(id: string, d: DocumentData): HistoryItem {
  return {
    id,
    recipient: d.recipient,
    giver: d.giver,
    name: d.name ?? '',
    url: d.url || undefined,
    imageUrl: d.imageUrl || undefined,
    price: typeof d.price === 'number' ? d.price : undefined,
    occasionId: d.occasionId || undefined,
    occasionName: d.occasionName || undefined,
    deliveredAt: toDate(d.deliveredAt) ?? new Date(),
    wasSurprise: !!d.wasSurprise,
    createdAt: toDate(d.createdAt),
  };
}

/** Quita claves vacías ('' / undefined / null) para no escribir campos sin valor. */
export function compact<T extends Record<string, unknown>>(o: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null || v === '') continue;
    out[k] = v;
  }
  return out as Partial<T>;
}
