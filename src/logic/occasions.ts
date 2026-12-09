// Ocasiones: archivado automático (calculado en cliente) y ocasiones anuales.
import { normalizeText, slugify } from './text';

export interface OccasionLike {
  id: string;
  name: string;
  date: Date;
  yearly: boolean;
}

const DAY = 86400000;

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function daysUntil(date: Date, today: Date = new Date()): number {
  return Math.round((startOfDay(date).getTime() - startOfDay(today).getTime()) / DAY);
}

/** Una ocasión con fecha anterior a hoy está archivada. */
export function isArchived(date: Date, today: Date = new Date()): boolean {
  return daysUntil(date, today) < 0;
}

/** Nombre para mostrar: las anuales llevan el año ("Reyes 2027"). */
export function occasionLabel(o: { name: string; date: Date; yearly: boolean }): string {
  return o.yearly ? `${o.name} ${o.date.getFullYear()}` : o.name;
}

export function upcoming<T extends OccasionLike>(list: T[], today: Date = new Date()): T[] {
  return list.filter((o) => !isArchived(o.date, today)).sort((a, b) => a.date.getTime() - b.date.getTime());
}

export function archived<T extends OccasionLike>(list: T[], today: Date = new Date()): T[] {
  return list.filter((o) => isArchived(o.date, today)).sort((a, b) => b.date.getTime() - a.date.getTime());
}

export function nextOccasion<T extends OccasionLike>(list: T[], today: Date = new Date()): T | undefined {
  return upcoming(list, today)[0];
}

/** Id determinista para la ocasión anual de un año: `${slug}-${año}`. */
export function yearlyId(name: string, year: number): string {
  return `${slugify(name)}-${year}`;
}

function nextYearDate(d: Date, today: Date): Date {
  let year = d.getFullYear() + 1;
  let next = new Date(year, d.getMonth(), d.getDate());
  while (isArchived(next, today)) {
    year++;
    next = new Date(year, d.getMonth(), d.getDate());
  }
  return next;
}

/**
 * Ocasiones anuales que faltan: para cada ocasión `yearly` archivada sin una equivalente
 * futura (mismo nombre base y mismo día/mes), propone la siguiente. Idempotente.
 */
export function missingYearly(list: OccasionLike[], today: Date = new Date()): OccasionLike[] {
  const key = (name: string, d: Date) => `${normalizeText(name)}|${d.getMonth()}-${d.getDate()}|${d.getFullYear()}`;
  const existing = new Set(list.map((o) => key(o.name, o.date)));
  const out = new Map<string, OccasionLike>();
  for (const o of list) {
    if (!o.yearly || !isArchived(o.date, today)) continue;
    const next = nextYearDate(o.date, today);
    if (existing.has(key(o.name, next))) continue;
    const id = yearlyId(o.name, next.getFullYear());
    if (!out.has(id)) out.set(id, { id, name: o.name, date: next, yearly: true });
  }
  return [...out.values()];
}
