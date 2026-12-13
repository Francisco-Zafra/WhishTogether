// Detección de duplicados (solo en cliente y solo para quien prepara la sorpresa).
import { jaccard, levenshtein, tokens } from './text';
import { cleanUrl } from './format';

/**
 * Normaliza una URL para comparar productos: quita query/fragment, "www.", barra final y
 * protocolo. En Amazon se reduce a "amazon:ASIN" (de /dp/XXXXXXXXXX o /gp/product/XXXXXXXXXX).
 */
export function normalizeUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let s = cleanUrl(raw);
  if (!s) return null;
  if (!/^[a-z]+:\/\//i.test(s)) s = 'https://' + s;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  if (/(^|\.)amazon\.[a-z.]+$/.test(host) || host === 'amzn.eu' || host === 'amzn.to') {
    const m = u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/asin)\/([A-Z0-9]{10})(?:[/?]|$)/i);
    if (m) return 'amazon:' + m[1].toUpperCase();
  }
  const path = u.pathname.replace(/\/+$/, '');
  return host + path;
}

export interface DupCandidate {
  name: string;
  url?: string | null;
}

export interface DupSource extends DupCandidate {
  id: string;
  /** de dónde viene: deseo del destinatario, otra sorpresa mía o histórico */
  kind: 'wish' | 'surprise' | 'history';
  /** año en que se regaló (solo histórico) */
  year?: number;
}

export interface DupMatch {
  level: 'same' | 'similar';
  source: DupSource;
}

export function namesSimilar(a: string, b: string): boolean {
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.length || !tb.length) return false;
  if (jaccard(ta, tb) >= 0.5) return true;
  const sa = ta.join(' ');
  const sb = tb.join(' ');
  const maxLen = Math.max(sa.length, sb.length);
  return maxLen > 0 && levenshtein(sa, sb) / maxLen <= 0.3;
}

/** Devuelve el aviso más fuerte (mismo > parecido) frente a las fuentes dadas. */
export function findDuplicate(candidate: DupCandidate, sources: DupSource[]): DupMatch | null {
  const cu = normalizeUrl(candidate.url);
  let similar: DupMatch | null = null;
  for (const src of sources) {
    if (cu) {
      const su = normalizeUrl(src.url);
      if (su && su === cu) return { level: 'same', source: src };
    }
    if (!similar && candidate.name.trim() && namesSimilar(candidate.name, src.name)) {
      similar = { level: 'similar', source: src };
    }
  }
  return similar;
}

export function duplicateMessage(m: DupMatch, recipientName: string): string {
  if (m.level === 'same') {
    if (m.source.kind === 'wish') return 'Es el mismo producto que uno de su lista';
    if (m.source.kind === 'surprise') return 'Ya tienes este producto en otra sorpresa';
    return `Es el mismo producto que «${m.source.name}», regalado${m.source.year ? ` en ${m.source.year}` : ''}`;
  }
  if (m.source.kind === 'history') {
    return `Puede que sea parecido a «${m.source.name}», regalada${m.source.year ? ` en ${m.source.year}` : ''}`;
  }
  if (m.source.kind === 'wish') return `Puede que sea parecido a «${m.source.name}», de la lista de ${recipientName}`;
  return `Puede que sea parecido a «${m.source.name}», otra de tus sorpresas`;
}
