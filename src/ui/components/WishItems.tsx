import { useEffect, useRef } from 'preact/hooks';
import Sortable from 'sortablejs';
import type { Ambiente, Occasion, ViewMode, Wish } from '../../types';
import { formatPrice } from '../../logic/format';
import { occasionLabel } from '../../logic/occasions';
import { occasionById, profileOf } from '../../state/store';
import { Avatar, Thumb } from './common';
import { Icon } from './Icon';
import { ART, GlazeOverlay, Svg } from '../ambientes/Decor';

export function occasionName(id?: string, map: Map<string, Occasion> = occasionById.value): string | undefined {
  const o = id ? map.get(id) : undefined;
  return o ? occasionLabel(o) : undefined;
}

export function wishMeta(w: { price?: number; occasionId?: string; notes?: string }, withNotes = true): string {
  return [formatPrice(w.price), occasionName(w.occasionId), withNotes ? w.notes : undefined].filter(Boolean).join(' · ');
}

function Price({ cents, ambiente }: { cents?: number; ambiente: Ambiente }) {
  if (cents === undefined) return null;
  if (ambiente === 'pixel') {
    return (
      <span class="price price--pixel">
        <Svg src={ART.moneda} size={12} />
        {Math.round(cents / 100)}
      </span>
    );
  }
  return <span class="price">{formatPrice(cents)}</span>;
}

function ItemThumb({ w, size, ambiente }: { w: Wish; size: number; ambiente: Ambiente }) {
  return (
    <span class="wthumb">
      <Thumb src={w.imageUrl} size={size} radius={ambiente === 'pixel' ? 0 : 12} />
      {ambiente === 'pasteleria' && <GlazeOverlay />}
    </span>
  );
}

interface RowProps {
  w: Wish;
  index: number;
  ambiente: Ambiente;
  draggable?: boolean;
  onOpen?: (w: Wish) => void;
  onGift?: (w: Wish, el: HTMLElement) => void;
  onKeyMove?: (from: number, to: number) => void;
}

export function WishRow({ w, index, ambiente, draggable, onOpen, onGift, onKeyMove }: RowProps) {
  const suggestedBy = w.createdBy !== w.owner ? profileOf(w.createdBy) : null;
  const meta = [occasionName(w.occasionId), w.notes].filter(Boolean).join(' · ');
  return (
    <li class="wrow" data-id={w.id}>
      <span class="wnum" key={`${w.id}-${index}`}>
        {ambiente === 'pixel' ? '' : index + 1}
      </span>
      <button type="button" class="wrow-main" onClick={() => onOpen?.(w)} disabled={!onOpen} aria-label={onOpen ? `Abrir ${w.name}` : undefined}>
        <span class="wthumb-wrap">
          <ItemThumb w={w} size={56} ambiente={ambiente} />
          {ambiente === 'pixel' && <span class="px-tag">#{index + 1}</span>}
        </span>
        <span class="wrow-text">
          <span class="wrow-name">{w.name}</span>
          <span class="wrow-meta">
            <Price cents={w.price} ambiente={ambiente} />
            {w.price !== undefined && meta && <span class="sep"> · </span>}
            <span class="wrow-meta-t">{meta}</span>
          </span>
          {suggestedBy && (
            <span class="wrow-sugg" style={{ color: suggestedBy.accent }}>
              <Avatar profile={suggestedBy} size={14} />
              Sugerido por {suggestedBy.name}
            </span>
          )}
        </span>
      </button>
      {draggable && (
        <button
          type="button"
          class="drag-handle"
          aria-label={`Prioridad ${index + 1} de ${w.name}. Arrastra o usa las flechas para moverlo`}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' && index > 0) {
              e.preventDefault();
              onKeyMove?.(index, index - 1);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              onKeyMove?.(index, index + 1);
            }
          }}
        >
          <Icon name="grip" size={20} stroke={2.4} />
        </button>
      )}
      {onGift && (
        <button
          type="button"
          class="gift-btn"
          aria-label={`Marcar ${w.name} como regalado`}
          onClick={(e) => onGift(w, (e.currentTarget as HTMLElement).closest('li') as HTMLElement)}
        >
          <Icon name="gift" size={18} />
        </button>
      )}
    </li>
  );
}

export function WishTile({ w, index, ambiente, onOpen, onGift }: RowProps) {
  const album = ambiente === 'album';
  return (
    <li class="wtile" data-id={w.id}>
      {album && <span class="washi" aria-hidden="true" />}
      <div class="wtile-frame">
        <div class="wtile-img">
          <button type="button" class="wtile-open" onClick={() => onOpen?.(w)} disabled={!onOpen} aria-label={onOpen ? `Abrir ${w.name}` : w.name}>
            <Thumb src={w.imageUrl} radius={album ? 2 : ambiente === 'pixel' ? 0 : 14} />
            {ambiente === 'pasteleria' && <GlazeOverlay />}
          </button>
          {!album && (
            <span class="wtile-num" aria-hidden="true" key={`${w.id}-${index}`}>
              {ambiente === 'pixel' ? `#${index + 1}` : index + 1}
            </span>
          )}
          {onGift && (
            <button
              type="button"
              class="wtile-gift"
              aria-label={`Marcar ${w.name} como regalado`}
              onClick={(e) => onGift(w, (e.currentTarget as HTMLElement).closest('li') as HTMLElement)}
            >
              <Icon name="gift" size={18} />
            </button>
          )}
        </div>
        <p class="wtile-name">{w.name}</p>
        <p class="wtile-price">
          <Price cents={w.price} ambiente={ambiente} />
          {album && <span class="album-n">nº {index + 1}</span>}
        </p>
      </div>
    </li>
  );
}

/**
 * Lista o cuadrícula. Con `onMove` activa arrastrar para reordenar (SortableJS, táctil).
 * Sortable mueve el DOM; lo revertimos y dejamos que el estado (Firestore) pinte el nuevo orden.
 */
export function WishCollection({ items, view, ambiente, onOpen, onGift, onMove }: {
  items: Wish[];
  view: ViewMode;
  ambiente: Ambiente;
  onOpen?: (w: Wish) => void;
  onGift?: (w: Wish, el: HTMLElement) => void;
  onMove?: (from: number, to: number) => void;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const moveRef = useRef(onMove);
  moveRef.current = onMove;
  const enabled = Boolean(onMove);

  useEffect(() => {
    if (!ref.current || !enabled) return;
    const s = Sortable.create(ref.current, {
      animation: 160,
      handle: view === 'list' ? '.drag-handle' : undefined,
      delay: view === 'grid' ? 220 : 0,
      delayOnTouchOnly: true,
      ghostClass: 'is-ghost',
      chosenClass: 'is-lifted',
      dragClass: 'is-dragging',
      forceFallback: true,
      fallbackClass: 'is-dragging',
      fallbackOnBody: true,
      scroll: true,
      bubbleScroll: true,
      onEnd: (evt) => {
        const { item, from, oldIndex, newIndex } = evt;
        if (oldIndex === undefined || newIndex === undefined || oldIndex === newIndex) return;
        from.removeChild(item);
        from.insertBefore(item, from.children[oldIndex] ?? null);
        moveRef.current?.(oldIndex, newIndex);
      },
    });
    return () => s.destroy();
  }, [enabled, view]);

  const Item = view === 'grid' ? WishTile : WishRow;
  return (
    <ul ref={ref} class={view === 'grid' ? 'wgrid' : 'wlist'}>
      {items.map((w, i) => (
        <Item
          key={w.id}
          w={w}
          index={i}
          ambiente={ambiente}
          draggable={enabled}
          onOpen={onOpen}
          onGift={onGift}
          onKeyMove={(from, to) => to < items.length && onMove?.(from, to)}
        />
      ))}
    </ul>
  );
}
