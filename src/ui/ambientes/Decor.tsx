// Decorados por ambiente. Cada ambiente es una capa de estilo (CSS con [data-ambiente]) +
// estos componentes decorativos. Están aislados aquí para poder sustituir las ilustraciones.
import type { CSSProperties } from 'preact';
import type { Ambiente } from '../../types';

import piruleta from '../../assets/ambientes/pasteleria/piruleta.svg?raw';
import caramelo from '../../assets/ambientes/pasteleria/caramelo.svg?raw';
import carameloAcento from '../../assets/ambientes/pasteleria/caramelo-acento.svg?raw';
import macaron from '../../assets/ambientes/pasteleria/macaron.svg?raw';
import macaronLavanda from '../../assets/ambientes/pasteleria/macaron-lavanda.svg?raw';
import donut from '../../assets/ambientes/pasteleria/donut.svg?raw';
import magdalena from '../../assets/ambientes/pasteleria/magdalena.svg?raw';
import tarta from '../../assets/ambientes/pasteleria/tarta.svg?raw';
import toldo from '../../assets/ambientes/pasteleria/toldo-feston.svg?raw';
import separador from '../../assets/ambientes/pasteleria/separador-feston.svg?raw';
import glaseado from '../../assets/ambientes/pasteleria/glaseado.svg?raw';
import destello from '../../assets/ambientes/pixel/destello.svg?raw';
import cofre from '../../assets/ambientes/pixel/cofre.svg?raw';
import moneda from '../../assets/ambientes/pixel/moneda.svg?raw';
import estrella from '../../assets/ambientes/pixel/estrella.svg?raw';
import mas from '../../assets/ambientes/pixel/mas.svg?raw';

export const ART = { cofre, moneda, estrella, mas, separador, glaseado, toldo };

export function Svg({ src, size, w, h, rotate, class: cls, style }: {
  src: string;
  size?: number;
  w?: number | string;
  h?: number | string;
  rotate?: number;
  class?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      class={`svg ${cls ?? ''}`}
      aria-hidden="true"
      style={{
        width: w ?? size,
        height: h ?? size,
        transform: rotate ? `rotate(${rotate}deg)` : undefined,
        ...style,
      }}
      dangerouslySetInnerHTML={{ __html: src }}
    />
  );
}

/** Coloca un elemento respecto al ancho de diseño (390 px): x > 195 se ancla a la derecha. */
function at(x: number, y: number, size: number): CSSProperties {
  return x > 195 ? { right: `${390 - x - size}px`, top: `${y}px` } : { left: `${x}px`, top: `${y}px` };
}

// ---------- Fiesta ----------
const CONFETTI: [number, number, number, number, string, number][] = [
  [150, 10, 10, 5, 'var(--accent)', 30], [198, 34, 7, 7, '#E9B949', 0], [238, 8, 11, 5, '#F09A86', -25],
  [270, 46, 8, 4, 'var(--accent)', 60], [300, 16, 9, 5, '#E9B949', -50], [176, 64, 8, 4, '#F09A86', -10],
  [110, 4, 7, 4, '#E9B949', 20], [250, 70, 6, 6, 'var(--accent)', 0], [330, 50, 9, 4, '#F09A86', 40],
  [355, 12, 7, 7, 'var(--tint)', 0], [80, 70, 8, 4, 'var(--accent)', -35], [12, 220, 9, 4, '#E9B949', 50],
  [372, 260, 8, 4, '#F09A86', -20], [8, 420, 7, 7, 'var(--tint)', 0], [374, 470, 9, 4, 'var(--accent)', 70],
  [10, 610, 8, 4, '#F09A86', -40], [372, 650, 7, 7, '#E9B949', 0],
];

function FiestaDecor() {
  return (
    <div class="decor" aria-hidden="true">
      {CONFETTI.map(([x, y, w, h, c, r], i) => (
        <span
          key={i}
          class="decor-confetti"
          style={{ ...at(x, y, w), width: w, height: h, background: c, transform: `rotate(${r}deg)`, borderRadius: w === h ? '50%' : 1 }}
        />
      ))}
    </div>
  );
}

// ---------- Pastelería ----------
const SWEETS: [string, number, number, number, number][] = [
  [piruleta, 352, 270, 54, 18], [caramelo, -16, 300, 44, -25], [macaron, 354, 420, 46, 15],
  [caramelo, -14, 470, 40, 35], [piruleta, -18, 560, 48, -20], [donut, 352, 560, 48, 20],
  [carameloAcento, 272, 58, 30, 10], [macaronLavanda, 224, 44, 32, -12],
];

function PasteleriaDecor() {
  return (
    <div class="decor" aria-hidden="true">
      {SWEETS.map(([src, x, y, s, r], i) => (
        <span key={i} class="decor-abs" style={at(x, y, s)}>
          <Svg src={src} size={s} rotate={r} />
        </span>
      ))}
    </div>
  );
}

export function PasteleriaAwning() {
  return (
    <div class="awning" aria-hidden="true">
      <div class="awning-stripes" />
      <Svg src={toldo} class="awning-scallop" w="100%" h={13} />
    </div>
  );
}

/** Estante con pasteles sobre la barra inferior. */
export function PasteleriaShelf() {
  return (
    <div class="shelf" aria-hidden="true">
      <div class="shelf-items">
        <Svg src={tarta} size={74} />
        <Svg src={magdalena} size={84} rotate={-4} />
        <span class="shelf-stack">
          <Svg src={macaron} size={44} />
          <span style={{ marginTop: -14 }}>
            <Svg src={macaronLavanda} size={54} />
          </span>
        </span>
        <Svg src={donut} size={66} />
        <Svg src={piruleta} size={76} rotate={8} />
      </div>
      <div class="shelf-board" />
    </div>
  );
}

export function GlazeOverlay() {
  return (
    <span class="glaze" aria-hidden="true">
      <Svg src={glaseado} w="100%" h={14} />
      <span class="sprinkle" style={{ left: '18%', top: 4, background: '#E9B949', transform: 'rotate(30deg)' }} />
      <span class="sprinkle" style={{ left: '52%', top: 8, background: '#F09A86', transform: 'rotate(-40deg)' }} />
      <span class="sprinkle" style={{ left: '78%', top: 3, background: 'var(--accent)', transform: 'rotate(70deg)' }} />
    </span>
  );
}

// ---------- Pixel ----------
const SPARKS: [number, number, number][] = [[300, 18, 15], [250, 62, 10], [8, 260, 15], [372, 330, 10], [6, 520, 15], [370, 600, 10]];

function PixelDecor() {
  return (
    <div class="decor" aria-hidden="true">
      {SPARKS.map(([x, y, s], i) => (
        <span key={i} class="decor-abs" style={at(x, y, s)}>
          <Svg src={destello} size={s} />
        </span>
      ))}
    </div>
  );
}

/** Barra de bloques con los días hasta la ocasión (máx. 8 bloques = 4 semanas). */
export function PixelCountdown({ days }: { days: number }) {
  const total = 8;
  const filled = Math.max(0, Math.min(total, total - Math.ceil(days / 4)));
  return (
    <span class="px-blocks" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} class={i < filled ? 'on' : ''} />
      ))}
    </span>
  );
}

// ---------- Acuarela ----------
function AcuarelaDecor() {
  return (
    <div class="decor" aria-hidden="true">
      <span class="blob" style={{ left: -40, top: -50, width: 260, height: 150, background: 'var(--accent)', opacity: 0.22, filter: 'blur(16px)', transform: 'rotate(-8deg)' }} />
      <span class="blob" style={{ right: -40, top: -30, width: 230, height: 130, background: '#E9A04B', opacity: 0.14, filter: 'blur(20px)', transform: 'rotate(12deg)' }} />
      <span class="blob" style={{ right: -60, top: 380, width: 200, height: 220, background: 'var(--accent)', opacity: 0.08, filter: 'blur(26px)', transform: 'rotate(20deg)' }} />
      <span class="blob" style={{ left: -70, top: 640, width: 220, height: 180, background: '#7FB3A6', opacity: 0.08, filter: 'blur(26px)' }} />
    </div>
  );
}

export function Decor({ ambiente }: { ambiente: Ambiente }) {
  switch (ambiente) {
    case 'fiesta':
      return <FiestaDecor />;
    case 'pasteleria':
      return <PasteleriaDecor />;
    case 'pixel':
      return <PixelDecor />;
    case 'acuarela':
      return <AcuarelaDecor />;
    default:
      return null;
  }
}

/** Texto de la franja de sorpresas según el ambiente. */
export function surpriseStripTitle(ambiente: Ambiente, n: number, occasion: string): string {
  switch (ambiente) {
    case 'fiesta':
      return n === 1 ? '¡1 sorpresa para ti!' : `¡${n} sorpresas para ti!`;
    case 'pasteleria':
      return n === 1 ? '1 sorpresa en el horno' : `${n} sorpresas en el horno`;
    case 'pixel':
      return n === 1 ? '1 COFRE SORPRESA' : `${n} COFRES SORPRESA`;
    default:
      return `Sorpresa · ${occasion}`;
  }
}
