// Derivación de colores a partir del acento elegido, para que cualquier color funcione.

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Oscurece hacia la tinta hasta alcanzar el contraste pedido sobre `bg`. */
export function darkenFor(color: string, bg: string, target = 4.5): string {
  if (contrast(color, bg) >= target) return color.toUpperCase();
  for (let t = 0.04; t <= 1; t += 0.04) {
    const c = mix(color, '#2B1E1E', t);
    if (contrast(c, bg) >= target) return c;
  }
  return '#2B1E1E';
}

export interface Theme {
  accent: string;
  /** texto en color de acento sobre fondo claro (≥ 4.5:1) */
  accentText: string;
  /** fondo sólido para botones con texto blanco (≥ 4.5:1) */
  accentStrong: string;
  tint: string; // ~15 %
  soft: string; // ~10 %
  bg: string;
  line: string;
  band: string; // separador grueso entre secciones
  chipBg: string; // fondo de conmutadores
  thumbBg: string;
}

export const INK = '#3B2B2B';
export const MUTED = '#735E5A';
const PAPER = '#FFFDFB';

export function deriveTheme(accent: string): Theme {
  const a = /^#[0-9a-f]{6}$/i.test(accent) ? accent.toUpperCase() : '#C24A36';
  const bg = mix(PAPER, a, 0.03);
  return {
    accent: a,
    accentText: darkenFor(mix(a, '#2B1E1E', 0.08), mix('#FFFFFF', a, 0.17)),
    accentStrong: darkenFor(a, '#FFFFFF', 4.5),
    tint: mix('#FFFFFF', a, 0.15),
    soft: mix('#FFFFFF', a, 0.1),
    bg,
    line: mix('#EFE6E0', a, 0.08),
    band: mix('#F7F1EC', a, 0.06),
    chipBg: mix('#F5EEE9', a, 0.06),
    thumbBg: mix('#FFFFFF', a, 0.13),
  };
}

export function themeStyle(t: Theme): Record<string, string> {
  return {
    '--accent': t.accent,
    '--accent-text': t.accentText,
    '--accent-strong': t.accentStrong,
    '--tint': t.tint,
    '--soft': t.soft,
    '--bg': t.bg,
    '--line': t.line,
    '--band': t.band,
    '--chip-bg': t.chipBg,
    '--thumb-bg': t.thumbBg,
  };
}

export const PALETTE: { name: string; hex: string }[] = [
  { name: 'Terracota', hex: '#C24A36' },
  { name: 'Frambuesa', hex: '#B8456B' },
  { name: 'Ámbar', hex: '#B86B1F' },
  { name: 'Caramelo', hex: '#8C6A2F' },
  { name: 'Salvia', hex: '#3F7D6E' },
  { name: 'Azul', hex: '#2F5E9E' },
  { name: 'Petróleo', hex: '#2E6E8C' },
  { name: 'Pizarra', hex: '#5B6470' },
  { name: 'Ciruela', hex: '#A3476F' },
  { name: 'Lavanda', hex: '#6E4A9A' },
];

export function colorName(hex: string): string {
  return PALETTE.find((p) => p.hex.toLowerCase() === hex.toLowerCase())?.name ?? 'Personalizado';
}
