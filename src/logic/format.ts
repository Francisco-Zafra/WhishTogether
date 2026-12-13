// Formatos en español (es-ES).

const eur0 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 });
const dayMonth = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const dayMonthYear = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const longDate = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
const monthShort = new Intl.DateTimeFormat('es-ES', { month: 'short' });

const clean = (s: string) => s.replace(/\./g, '').replace(/ /g, ' ');

/** 32900 → "329 €"; 3550 → "35,50 €" */
export function formatPrice(cents: number | undefined | null): string {
  if (cents === undefined || cents === null || !Number.isFinite(cents)) return '';
  return (cents % 100 === 0 ? eur0 : eur2).format(cents / 100).replace(/ /g, ' ');
}

/** Para el campo de precio del formulario: 3800 → "38,00 €" */
export function formatPriceInput(cents: number | undefined | null): string {
  if (cents === undefined || cents === null) return '';
  return eur2.format(cents / 100).replace(/ /g, ' ');
}

/** "1.299,90 €", "38", "38,5" → céntimos; vacío → undefined */
export function parsePriceInput(s: string): number | undefined {
  const t = s.replace(/[€\s]/g, '');
  if (!t) return undefined;
  let norm = t;
  if (norm.includes(',')) norm = norm.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(norm)) norm = norm.replace(/\./g, '');
  const n = Number(norm);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.round(n * 100);
}

/** "6 ene" */
export function formatDayMonth(d: Date): string {
  return clean(dayMonth.format(d));
}

/** "6 ene 2027" */
export function formatDayMonthYear(d: Date): string {
  return clean(dayMonthYear.format(d)).replace(/ de /g, ' ');
}

/** "6 de enero de 2027" */
export function formatLongDate(d: Date): string {
  return longDate.format(d);
}

export function formatMonthShort(d: Date): string {
  return clean(monthShort.format(d));
}

/** Date → "2026-12-09" (para <input type=date>) en hora local */
export function toInputDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** "2026-12-09" → Date local a medianoche */
export function fromInputDate(s: string): Date | null {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

const URL_IN_TEXT = /https?:\/\/[^\s<>"']+/i;

/**
 * Deja solo la URL. Las apps suelen compartir "Nombre del producto https://amzn.eu/d/…",
 * y si eso se pega en el campo del enlace se guarda entero.
 */
export function cleanUrl(raw: string | undefined | null): string {
  const s = (raw ?? '').trim();
  const m = s.match(URL_IN_TEXT);
  return m ? m[0].replace(/[).,;]+$/, '') : s;
}

export function hostOf(raw: string): string {
  const url = cleanUrl(raw);
  try {
    return new URL(/^[a-z]+:\/\//i.test(url) ? url : 'https://' + url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function ensureProtocol(raw: string): string {
  const url = cleanUrl(raw);
  return /^[a-z]+:\/\//i.test(url) ? url : 'https://' + url;
}

export function initialOf(name: string | undefined): string {
  return (name?.trim()[0] ?? '?').toUpperCase();
}
