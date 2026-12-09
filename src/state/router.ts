// Hash router (#/tablero, #/ficha…) para que funcione en GitHub Pages sin 404.
import { signal } from '@preact/signals';

export interface Route {
  path: string;
  segments: string[];
  params: URLSearchParams;
}

function parse(): Route {
  const raw = location.hash.replace(/^#/, '') || '/tablero';
  const [p, q = ''] = raw.split('?');
  const path = p.startsWith('/') ? p : '/' + p;
  return { path, segments: path.split('/').filter(Boolean), params: new URLSearchParams(q) };
}

export const route = signal<Route>(parse());

window.addEventListener('hashchange', () => {
  route.value = parse();
});

type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => unknown };

let depth = 0;

export function navigate(to: string, opts: { replace?: boolean; transition?: boolean } = {}) {
  const go = () => {
    const hash = '#' + to;
    if (opts.replace) {
      history.replaceState(null, '', hash);
      route.value = parse();
    } else if (location.hash !== hash) {
      depth++;
      location.hash = hash;
    } else {
      route.value = parse();
    }
  };
  const d = document as ViewTransitionDoc;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (opts.transition && d.startViewTransition && !reduce) d.startViewTransition(go);
  else go();
}

/** Vuelve atrás dentro de la app; si se entró directamente a la pantalla, va a `fallback`. */
export function back(fallback = '/tablero') {
  if (depth > 0) {
    depth--;
    history.back();
  } else {
    navigate(fallback, { replace: true });
  }
}

export const tabOf = (r: Route) => r.segments[0] ?? 'tablero';
