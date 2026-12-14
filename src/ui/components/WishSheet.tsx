import { signal } from '@preact/signals';
import type { Wish } from '../../types';
import { ensureProtocol, formatPrice, hostOf, plural } from '../../logic/format';
import { isPack, packSummary } from '../../logic/packs';
import { packPieces, profileOf, wishes } from '../../state/store';
import { Avatar, Sheet, Thumb } from './common';
import { Icon } from './Icon';
import { openGift } from './GiftSheet';
import { openLightbox } from './Lightbox';
import { PackThumb, occasionName } from './WishItems';
import { themeVars } from './Themed';

/** Detalle de solo lectura de un deseo del otro (no puede editarlo). Guarda el id para verlo en vivo. */
export const wishDetail = signal<string | null>(null);

export function openWish(w: Wish) {
  wishDetail.value = w.id;
}

function ExtLink({ url }: { url: string }) {
  return (
    <a class="ext-link" href={ensureProtocol(url)} target="_blank" rel="noopener noreferrer">
      <Icon name="link" size={14} />
      {hostOf(url)}
    </a>
  );
}

function Photo({ w, size }: { w: Wish; size?: number }) {
  if (!w.imageUrl) return <Thumb size={size} radius={size ? 12 : 16} class={size ? undefined : 'wsheet-img'} />;
  return (
    <button
      type="button"
      class={size ? 'wsheet-img-btn wsheet-img-btn--sm' : 'wsheet-img-btn'}
      aria-label={`Ver la foto de ${w.name} en grande`}
      onClick={() => openLightbox(w.imageUrl!, w.name)}
    >
      <Thumb src={w.imageUrl} size={size} radius={size ? 12 : 16} class={size ? undefined : 'wsheet-img'} />
    </button>
  );
}

export function WishSheet() {
  const id = wishDetail.value;
  const w = id ? wishes.value.find((x) => x.id === id) : undefined;
  const close = () => (wishDetail.value = null);
  const owner = w ? profileOf(w.owner) : null;
  const suggestedBy = w && w.createdBy !== w.owner ? profileOf(w.createdBy) : null;
  const pieces = w && isPack(w) ? packPieces.value.get(w.id) ?? [] : null;
  const sum = pieces ? packSummary(pieces) : null;
  const meta = w
    ? [sum && plural(sum.count, 'pieza', 'piezas'), formatPrice(sum ? sum.price : w.price), occasionName(w.occasionId)]
        .filter(Boolean)
        .join(' · ')
    : '';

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
            {pieces ? (
              <div class="sheet-head">
                <PackThumb images={sum!.images} size={56} radius={14} />
                <div class="minw0">
                  <h2 id="wish-t" class="sheet-title">{w.name}</h2>
                  {meta && <p class="sheet-sub">{meta}</p>}
                </div>
              </div>
            ) : (
              <>
                {w.imageUrl && <Photo w={w} />}
                <div class="minw0">
                  <h2 id="wish-t" class="sheet-title">{w.name}</h2>
                  {meta && <p class="sheet-sub">{meta}</p>}
                </div>
              </>
            )}
            {suggestedBy && (
              <p class="wrow-sugg" style={{ color: suggestedBy.accent }}>
                <Avatar profile={suggestedBy} size={14} />
                Sugerido por {suggestedBy.name}
              </p>
            )}
            {w.notes && <p class="wsheet-notes">{w.notes}</p>}
            {!pieces && w.url && <ExtLink url={w.url} />}
            {pieces && (
              <>
                <p class="sheet-note">Va todo junto: al marcarlo como regalado pasa entero al histórico.</p>
                <ul class="pack-pieces">
                  {pieces.map((p) => (
                    <li key={p.id} class="pack-piece--ro">
                      <Photo w={p} size={56} />
                      <div class="grow minw0 pack-piece-t">
                        <span class="row-name">{p.name}</span>
                        {p.price !== undefined && <span class="row-meta">{formatPrice(p.price)}</span>}
                        {p.notes && <span class="pack-piece-notes">{p.notes}</span>}
                        {p.url && <ExtLink url={p.url} />}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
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
