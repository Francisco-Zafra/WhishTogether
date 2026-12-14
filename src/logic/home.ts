// Lista común «Casa»: deseos con owner = HOME, que no son de ninguno de los dos.
// Los editan los dos y, al conseguirlos, pasan al histórico con recipient = HOME.
import type { Uid, Wish } from '../types';
import { formatPrice } from './format';
import { packSummary } from './packs';

export const HOME: Uid = 'casa';
export const isHome = (uid: Uid | undefined) => uid === HOME;

// ---------- habitaciones ----------
// La habitación es una etiqueta de texto en cada cosa de casa. Estas salen siempre para elegir;
// las que os inventéis aparecen en cuanto alguna cosa las usa.
export const DEFAULT_ROOMS = ['Salón', 'Cocina', 'Dormitorio', 'Baño', 'Terraza', 'Entrada'] as const;
export const MAX_ROOM = 40;

const ROOM_ICONS: Record<string, string> = {
  salon: 'sofa',
  cocina: 'utensils',
  dormitorio: 'bed',
  habitacion: 'bed',
  bano: 'bath',
  aseo: 'bath',
  terraza: 'leaf',
  jardin: 'leaf',
  balcon: 'leaf',
  entrada: 'door',
  recibidor: 'door',
  despacho: 'book',
  estudio: 'book',
};

/** Clave para comparar nombres de habitación: sin mayúsculas, tildes ni espacios de más. */
export const roomKey = (name: string) =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');

export function roomIcon(name: string): string {
  const k = roomKey(name);
  return ROOM_ICONS[k] ?? ROOM_ICONS[k.split(' ')[0]] ?? 'home';
}

// Cada habitación con su color suave (fondo) y su tono oscuro para el texto (≥ 4.5:1 sobre el fondo).
export interface RoomColor { bg: string; fg: string }
const ROOM_SWATCHES: RoomColor[] = [
  { bg: '#F6DCD2', fg: '#8E3F2A' }, // terracota
  { bg: '#F6E6BF', fg: '#7A5A0E' }, // mostaza
  { bg: '#E7DFF3', fg: '#5A4284' }, // lavanda
  { bg: '#D6E8F1', fg: '#285772' }, // cielo
  { bg: '#DCEBD6', fg: '#3A6634' }, // hoja
  { bg: '#F8DFCB', fg: '#86491E' }, // melocotón
  { bg: '#DEE4EC', fg: '#3F4F66' }, // pizarra
  { bg: '#F3DCE6', fg: '#86385C' }, // rosa
];
const ROOM_COLOR_INDEX: Record<string, number> = {
  salon: 0, cocina: 1, dormitorio: 2, habitacion: 2, bano: 3, aseo: 3,
  terraza: 4, jardin: 4, balcon: 4, entrada: 5, recibidor: 5, despacho: 6, estudio: 6,
};

export function roomColor(name: string): RoomColor {
  const k = roomKey(name);
  const known = ROOM_COLOR_INDEX[k] ?? ROOM_COLOR_INDEX[k.split(' ')[0]];
  if (known !== undefined) return ROOM_SWATCHES[known];
  // Las inventadas: siempre el mismo color para el mismo nombre.
  let h = 0;
  for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ROOM_SWATCHES[h % ROOM_SWATCHES.length];
}

export const roomVars = (name: string) => {
  const c = roomColor(name);
  return { '--room-bg': c.bg, '--room-fg': c.fg } as Record<string, string>;
};

/** Limpia lo que se escribe a mano; si coincide con una habitación conocida, usa ese nombre. */
export function cleanRoom(input: string, known: string[] = []): string | undefined {
  const v = input.trim().replace(/\s+/g, ' ').slice(0, MAX_ROOM);
  if (!v) return undefined;
  const k = roomKey(v);
  return [...DEFAULT_ROOMS, ...known].find((r) => roomKey(r) === k) ?? v[0].toUpperCase() + v.slice(1);
}

/** Habitaciones para elegir: las de siempre y las que ya usáis, sin repetir. */
export function roomOptions(items: Pick<Wish, 'room'>[]): string[] {
  const out: string[] = [...DEFAULT_ROOMS];
  for (const w of items) {
    if (w.room && !out.some((r) => roomKey(r) === roomKey(w.room!))) out.push(w.room);
  }
  return out;
}

/** Habitaciones en uso con cuántas cosas tiene cada una, en el orden de roomOptions. */
export function roomCounts(items: Pick<Wish, 'room'>[]): { room: string; count: number }[] {
  return roomOptions(items)
    .map((room) => ({ room, count: items.filter((w) => w.room && roomKey(w.room) === roomKey(room)).length }))
    .filter((r) => r.count > 0);
}

/** Habitación común de las piezas al juntarlas en un pack (si todas tienen la misma). */
export function commonRoom(pieces: Pick<Wish, 'room'>[]): string | undefined {
  const keys = new Set(pieces.map((p) => (p.room ? roomKey(p.room) : '')));
  return keys.size === 1 && pieces[0]?.room ? pieces[0].room : undefined;
}

// ---------- compartir ----------
/** Texto de la lista para mandar por WhatsApp: nombre, precio y enlace; los packs con sus piezas. */
export function homeListText(items: Wish[], pieces: Map<string, Wish[]>, room?: string): string {
  const title = room ? `Nuestra casa · ${room}` : 'Nuestra casa';
  const line = (w: Pick<Wish, 'name' | 'price'>, prefix: string) =>
    `${prefix}${w.name}${w.price !== undefined ? ` · ${formatPrice(w.price)}` : ''}`;
  const out: string[] = [title, ''];
  items.forEach((w, i) => {
    const ps = w.kind === 'pack' ? pieces.get(w.id) ?? [] : null;
    const price = ps ? packSummary(ps).price : w.price;
    out.push(line({ name: w.name, price }, `${i + 1}. `));
    if (!room && w.room) out[out.length - 1] += ` (${w.room})`;
    if (ps) {
      for (const p of ps) {
        out.push(line(p, '   - '));
        if (p.url) out.push(`     ${p.url}`);
      }
    } else if (w.url) {
      out.push(`   ${w.url}`);
    }
  });
  return out.join('\n');
}
