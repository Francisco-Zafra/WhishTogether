// Packs: un deseo con kind 'pack' agrupa otros deseos (sus piezas), que llevan packId.
// Las piezas siguen siendo deseos normales: conservan foto, enlace, precio y notas.
import type { Wish } from '../types';
import { ORDER_STEP } from './order';

export const isPack = (w: Pick<Wish, 'kind'>) => w.kind === 'pack';

/** Lo que se ve en la lista: deseos sueltos y packs (las piezas van dentro de su pack). */
export const topLevel = <T extends Pick<Wish, 'packId'>>(list: T[]) => list.filter((w) => !w.packId);

/** Piezas de cada pack, ordenadas por su `order`. */
export function piecesByPack(list: Wish[]): Map<string, Wish[]> {
  const m = new Map<string, Wish[]>();
  for (const w of list) {
    if (!w.packId) continue;
    if (!m.has(w.packId)) m.set(w.packId, []);
    m.get(w.packId)!.push(w);
  }
  for (const l of m.values()) l.sort((a, b) => a.order - b.order);
  return m;
}

export interface PackSummary {
  count: number;
  /** Suma de los precios conocidos; undefined si ninguna pieza tiene precio. */
  price?: number;
  /** Hasta 4 fotos para el mosaico. */
  images: string[];
}

export function packSummary(pieces: Pick<Wish, 'price' | 'imageUrl'>[]): PackSummary {
  const priced = pieces.filter((p) => p.price !== undefined);
  return {
    count: pieces.length,
    price: priced.length ? priced.reduce((s, p) => s + (p.price as number), 0) : undefined,
    images: pieces.map((p) => p.imageUrl).filter((u): u is string => !!u).slice(0, 4),
  };
}

/** Ocasión común de las piezas al juntarlas (si todas tienen la misma). */
export function commonOccasion(pieces: Pick<Wish, 'occasionId'>[]): string | undefined {
  const ids = new Set(pieces.map((p) => p.occasionId));
  return ids.size === 1 ? [...ids][0] : undefined;
}

/**
 * `order` para las piezas al separar un pack: la primera ocupa el sitio del pack y el resto
 * se reparte entre él y el siguiente deseo de la lista.
 */
export function ordersAfterSeparate(packOrder: number, nextOrder: number | undefined, n: number): number[] {
  const end = nextOrder ?? packOrder + ORDER_STEP * n;
  const step = (end - packOrder) / n;
  return Array.from({ length: n }, (_, i) => packOrder + step * i);
}
