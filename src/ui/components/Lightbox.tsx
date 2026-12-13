import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { Icon } from './Icon';

/** Foto a pantalla completa. Se cierra tocando en cualquier sitio o con Escape. */
export const lightbox = signal<{ src: string; alt: string } | null>(null);

export function openLightbox(src: string, alt: string) {
  lightbox.value = { src, alt };
}

export function Lightbox() {
  const l = lightbox.value;
  const close = () => (lightbox.value = null);
  useEffect(() => {
    if (!l) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Que Escape no cierre también la hoja que hay debajo.
      e.stopImmediatePropagation();
      close();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [l]);
  if (!l) return null;
  return (
    <div class="lightbox" role="dialog" aria-modal="true" aria-label={l.alt} onClick={close}>
      <img src={l.src} alt={l.alt} referrerpolicy="no-referrer" />
      <button type="button" class="lightbox-x" aria-label="Cerrar foto" autoFocus>
        <Icon name="x" size={22} />
      </button>
    </div>
  );
}
