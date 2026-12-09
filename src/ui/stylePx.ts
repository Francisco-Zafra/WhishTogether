import { options } from 'preact';

// Preact 11 ya no añade «px» a los valores numéricos de `style` (Preact 10 sí).
// Restauramos ese comportamiento para todos los elementos DOM: `width: 15` → `15px`.
const NON_DIMENSIONAL = /acit|ex(?:s|g|n|p|$)|rph|grid|ows|mnc|ntw|ine[ch]|zoo|^ord|itera/i;

const prev = options.vnode;
options.vnode = (vnode) => {
  const props = vnode.props as { style?: unknown } | null;
  const style = props?.style;
  if (typeof vnode.type === 'string' && style && typeof style === 'object') {
    let fixed: Record<string, unknown> | null = null;
    for (const key in style as Record<string, unknown>) {
      const v = (style as Record<string, unknown>)[key];
      if (typeof v === 'number' && v !== 0 && key[0] !== '-' && !NON_DIMENSIONAL.test(key)) {
        fixed ??= { ...(style as Record<string, unknown>) };
        fixed[key] = `${v}px`;
      }
    }
    if (fixed) props!.style = fixed;
  }
  prev?.(vnode);
};
