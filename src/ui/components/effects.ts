// Animaciones imperativas (Web Animations API): confeti, "volar al histórico", celebraciones.
import { signal } from '@preact/signals';
import type { Ambiente } from '../../types';

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const PALETTES: Record<string, string[]> = {
  fiesta: ['var(--accent)', '#E9B949', '#F09A86', 'var(--tint)'],
  pasteleria: ['#FBD9CF', '#EAE0F5', '#FBEDC4', '#F7D4C9', '#BFE3D6'],
  album: ['var(--tint)', 'var(--accent)', '#E9B949'],
};

/** Explosión de confeti desde un punto (por defecto, centro superior de la pantalla). */
export function confettiBurst(opts: { x?: number; y?: number; palette?: string[]; count?: number; root?: HTMLElement } = {}) {
  if (reducedMotion()) return;
  const root = opts.root ?? (document.querySelector('.app') as HTMLElement) ?? document.body;
  const rect = root.getBoundingClientRect();
  const x = opts.x ?? rect.left + rect.width / 2;
  const y = opts.y ?? rect.top + rect.height * 0.35;
  const colors = opts.palette ?? PALETTES.fiesta;
  const layer = document.createElement('div');
  layer.className = 'fx-layer';
  document.body.appendChild(layer);
  const n = opts.count ?? 70;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('span');
    p.className = 'fx-confetti';
    const w = 6 + Math.random() * 6;
    p.style.width = `${w}px`;
    p.style.height = `${Math.random() < 0.3 ? w : w / 2}px`;
    p.style.borderRadius = Math.random() < 0.3 ? '50%' : '2px';
    p.style.background = colors[i % colors.length];
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    layer.appendChild(p);
    const angle = Math.random() * Math.PI * 2;
    const dist = 80 + Math.random() * 180;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 120;
    const rot = (Math.random() - 0.5) * 720;
    p.animate(
      [
        { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(calc(-50% + ${dx * 1.15}px), calc(-50% + ${dy + 380}px)) rotate(${rot}deg)`, opacity: 0 },
      ],
      { duration: 1400 + Math.random() * 600, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' },
    );
  }
  setTimeout(() => layer.remove(), 2300);
}

/** Manchas suaves que se expanden y desvanecen (Acuarela). */
function watercolorSplash() {
  if (reducedMotion()) return;
  const layer = document.createElement('div');
  layer.className = 'fx-layer';
  document.body.appendChild(layer);
  const root = (document.querySelector('.app') as HTMLElement).getBoundingClientRect();
  for (let i = 0; i < 4; i++) {
    const b = document.createElement('span');
    b.className = 'fx-blob';
    b.style.left = `${root.left + root.width * (0.2 + Math.random() * 0.6)}px`;
    b.style.top = `${root.top + root.height * (0.2 + Math.random() * 0.4)}px`;
    layer.appendChild(b);
    b.animate(
      [
        { transform: 'translate(-50%,-50%) scale(0.2)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 0.35, offset: 0.4 },
        { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 0 },
      ],
      { duration: 1400, delay: i * 120, easing: 'ease-out', fill: 'forwards' },
    );
  }
  setTimeout(() => layer.remove(), 2000);
}

export interface PixelDialog {
  id: number;
  title: string;
  text: string;
}
export const pixelDialog = signal<PixelDialog | null>(null);

/** Celebración al añadir / aceptar / regalar, según el ambiente del tablero. */
export function celebrate(ambiente: Ambiente, kind: 'add' | 'accept' | 'gift', itemName: string) {
  switch (ambiente) {
    case 'fiesta':
      confettiBurst();
      break;
    case 'pasteleria':
      confettiBurst({ palette: PALETTES.pasteleria, count: 45 });
      break;
    case 'album':
      if (kind === 'gift') confettiBurst({ palette: PALETTES.album, count: 35 });
      break;
    case 'acuarela':
      watercolorSplash();
      break;
    case 'pixel': {
      const text =
        kind === 'gift'
          ? `${itemName} entregado. ¡Misión cumplida!`
          : `${itemName} añadido a tu inventario.`;
      pixelDialog.value = { id: Date.now(), title: '¡OBJETO CONSEGUIDO!', text };
      setTimeout(() => {
        if (pixelDialog.value && Date.now() - pixelDialog.value.id >= 2400) pixelDialog.value = null;
      }, 2600);
      break;
    }
    default:
      break;
  }
}

/** La fila se encoge y "vuela" al icono de Histórico, que da un bote. */
export async function flyToHistory(el: Element | null): Promise<void> {
  const target = document.querySelector('[data-nav="historico"] svg') as HTMLElement | null;
  if (!el || !target || reducedMotion()) {
    bump(target);
    return;
  }
  const from = el.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const ghost = el.cloneNode(true) as HTMLElement;
  ghost.classList.add('fx-ghost');
  Object.assign(ghost.style, {
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
  });
  document.body.appendChild(ghost);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const anim = ghost.animate(
    [
      { transform: 'translate(0,0) scale(1)', opacity: 1, borderRadius: '12px' },
      { transform: `translate(${dx * 0.3}px, ${dy * 0.2 - 30}px) scale(0.6)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.06)`, opacity: 0.4, borderRadius: '50%' },
    ],
    { duration: 650, easing: 'cubic-bezier(0.5, 0, 0.6, 1)', fill: 'forwards' },
  );
  await anim.finished.catch(() => undefined);
  ghost.remove();
  bump(target);
}

export function bump(el: Element | null) {
  if (!el || reducedMotion()) return;
  (el as HTMLElement).animate(
    [
      { transform: 'translateY(0) scale(1)' },
      { transform: 'translateY(-7px) scale(1.18)' },
      { transform: 'translateY(0) scale(0.95)' },
      { transform: 'translateY(0) scale(1)' },
    ],
    { duration: 480, easing: 'ease-out' },
  );
}

/** Desliza un elemento hacia un lado antes de quitarlo (descartar sugerencia). */
export async function slideOut(el: Element | null, dir: 1 | -1 = -1): Promise<void> {
  if (!el || reducedMotion()) return;
  const h = (el as HTMLElement).offsetHeight;
  const a = (el as HTMLElement).animate(
    [
      { transform: 'translateX(0)', opacity: 1, height: `${h}px` },
      { transform: `translateX(${dir * 110}%)`, opacity: 0, height: `${h}px`, offset: 0.7 },
      { transform: `translateX(${dir * 110}%)`, opacity: 0, height: '0px', paddingTop: '0px', paddingBottom: '0px' },
    ],
    { duration: 380, easing: 'ease-in', fill: 'forwards' },
  );
  await a.finished.catch(() => undefined);
}

/** Aceptar sugerencia: se desliza hacia abajo, hacia la lista. */
export async function slideDown(el: Element | null): Promise<void> {
  if (!el || reducedMotion()) return;
  const a = (el as HTMLElement).animate(
    [
      { transform: 'translateY(0)', opacity: 1 },
      { transform: 'translateY(60px)', opacity: 0 },
    ],
    { duration: 320, easing: 'ease-in', fill: 'forwards' },
  );
  await a.finished.catch(() => undefined);
}
