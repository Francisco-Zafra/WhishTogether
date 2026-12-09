// Normalización de texto para comparar nombres de regalos.

const STOPWORDS = new Set([
  'de', 'del', 'la', 'las', 'el', 'los', 'un', 'una', 'unos', 'unas', 'y', 'o', 'u', 'e', 'con', 'sin',
  'para', 'por', 'en', 'a', 'al', 'lo', 'su', 'sus', 'mi', 'mis', 'tu', 'tus', 'que', 'muy', 'mas',
  'the', 'of', 'and', 'for', 'with', 'set', 'pack',
]);

export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** minúsculas, sin tildes ni signos, espacios simples */
export function normalizeText(s: string): string {
  return stripAccents(s.toLowerCase())
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokens(s: string): string[] {
  return normalizeText(s)
    .split(' ')
    .filter((t) => t && !STOPWORDS.has(t));
}

export function jaccard(a: string[], b: string[]): number {
  const A = new Set(a);
  const B = new Set(b);
  if (A.size === 0 && B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export function slugify(s: string): string {
  return normalizeText(s).replace(/ñ/g, 'n').replace(/\s+/g, '-') || 'ocasion';
}
