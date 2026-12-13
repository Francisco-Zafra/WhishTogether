import { signal } from '@preact/signals';
import type { Wish } from '../../types';
import { ensureProtocol, formatPrice, hostOf } from '../../logic/format';
import { profileOf } from '../../state/store';
import { Avatar, Sheet, Thumb } from './common';
import { Icon } from './Icon';
import { openGift } from './GiftSheet';
import { openLightbox } from './Lightbox';
import { occasionName } from './WishItems';
import { themeVars } from './Themed';

/** Detalle de solo lectura de un deseo del otro (no puede editarlo). */
export const wishDetail = signal<Wish | null>(null);

export function openWish(w: Wish) {
  wishDetail.value = w;
}

export function WishSheet() {
  const w = wishDetail.value;
  const close = () => (wishDetail.value = null);
  const owner = w ? profileOf(w.owner) : null;
  const suggestedBy = w && w.createdBy !== w.owner ? profileOf(w.createdBy) : null;
  const meta = w ? [formatPrice(w.price), occasionName(w.occasionId)].filter(Boolean).join(' · ') : '';

  const gift = () => {
    if (!w) return;
    const el = document.querySelector<HTMLElement>(`[data-id="${w.id}"]`);
    close();
    openGift({ kind: 'wish', item: w, el });
  };

  return (
    <div style={owner ? themeVars(owner) : undefined}>
      <Sheet open={!!w} onClose={close} labelledBy="wish-t">
        {w && (
          <>
            {w.imageUrl && (
              <button type="button" class="wsheet-img-btn" aria-label={`Ver la foto de ${w.name} en grande`} onClick={() => openLightbox(w.imageUrl!, w.name)}>
                <Thumb src={w.imageUrl} class="wsheet-img" radius={16} />
              </button>
            )}
            <div class="minw0">
              <h2 id="wish-t" class="sheet-title">{w.name}</h2>
              {meta && <p class="sheet-sub">{meta}</p>}
            </div>
            {suggestedBy && (
              <p class="wrow-sugg" style={{ color: suggestedBy.accent }}>
                <Avatar profile={suggestedBy} size={14} />
                Sugerido por {suggestedBy.name}
              </p>
            )}
            {w.notes && <p class="wsheet-notes">{w.notes}</p>}
            {w.url && (
              <a class="ext-link" href={ensureProtocol(w.url)} target="_blank" rel="noopener noreferrer">
                <Icon name="link" size={14} />
                {hostOf(w.url)}
              </a>
            )}
            <div class="sheet-actions">
              <button type="button" class="btn btn--outline" onClick={close}>Cerrar</button>
              <button type="button" class="btn btn--accent btn--wide" onClick={gift}>
                <Icon name="gift" size={18} />
                Regalado
              </button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}
