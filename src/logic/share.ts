// Parseo de lo que llega desde otras apps (Web Share Target).

export interface SharedInput {
  title?: string | null;
  text?: string | null;
  url?: string | null;
}

export interface SharedDraft {
  name: string;
  url: string;
  /** céntimos */
  price?: number;
}

const URL_RE = /https?:\/\/[^\s<>"']+/i;
const PRICE_RE = /(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})?)\s?€/;

/** "1.299,99" → 129999 céntimos */
export function parseEuroAmount(s: string): number | undefined {
  const clean = s.replace(/[\s.]/g, '').replace(',', '.');
  const n = Number(clean);
  return Number.isFinite(n) ? Math.round(n * 100) : undefined;
}

export function parseShared(input: SharedInput): SharedDraft {
  const title = (input.title ?? '').trim();
  const text = (input.text ?? '').trim();
  let url = (input.url ?? '').trim();
  if (!url) {
    const m = text.match(URL_RE);
    if (m) url = m[0].replace(/[).,;]+$/, '');
  }
  let name = title;
  if (!name) {
    const firstLine = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !URL_RE.test(l));
    name = firstLine ?? text.split(/\r?\n/)[0]?.replace(URL_RE, '').trim() ?? '';
  }
  // Amazon suele compartir: "Mira este producto: <nombre> <url>"
  name = name.replace(URL_RE, '').replace(/^(mira (este|esto)[^:]*:|echa un vistazo[^:]*:)\s*/i, '').trim();
  if (name.length > 200) name = name.slice(0, 197) + '…';
  const pm = `${title}\n${text}`.match(PRICE_RE);
  const price = pm ? parseEuroAmount(pm[1]) : undefined;
  return { name, url, price };
}
