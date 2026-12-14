import type { CSSProperties } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import Sortable from 'sortablejs';
import type { Ambiente, Occasion, ViewMode, Wish } from '../../types';
import { formatPrice, plural } from '../../logic/format';
import { occasionLabel } from '../../logic/occasions';
import { isPack, packSummary, type PackSummary } from '../../logic/packs';
import { isHome } from '../../logic/home';
import { occasionById, packPieces, profileOf } from '../../state/store';
import { Avatar, Thumb } from './common';
import { RoomTag } from './Rooms';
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

/** Resumen de un pack a partir de sus piezas (vacío si `w` no es un pack). */
export function summaryOf(w: Wish): PackSummary | null {
  return isPack(w) ? packSummary(packPieces.value.get(w.id) ?? []) : null;
}

/** Precio que cuenta para ordenar: el del deseo o la suma de las piezas del pack. */
export function priceOf(w: Wish): number | undefined {
  return summaryOf(w)?.price ?? w.price;
}

/** Mosaico con las fotos de las piezas de un pack (1 a 4). */
export function PackThumb({ images, size, radius = 12 }: { images: string[]; size?: number; radius?: number }) {
  const style: CSSProperties = size ? { width: size, height: size, borderRadius: radius } : { borderRadius: radius };
  return (
    <div class={`thumb pack-thumb pack-thumb--${Math.max(1, images.length)}`} style={style}>
      {images.length === 0 ? (
        <span class="thumb-ph" aria-label="Pack">
          <Icon name="pack" size={size ? Math.max(14, Math.round(size * 0.4)) : 24} stroke={1.8} />
        </span>
      ) : (
        images.map((src, i) => <img key={i} src={src} alt="" loading="lazy" referrerpolicy="no-referrer" />)
      )}
    </div>
  );
}

function ItemThumb({ w, size, ambiente }: { w: Wish; size?: number; ambiente: Ambiente }) {
  const sum = summaryOf(w);
  const radius = ambiente === 'pixel' ? 0 : 12;
  return (
    <span class="wthumb">
      {sum ? <PackThumb images={sum.images} size={size} radius={radius} /> : <Thumb src={w.imageUrl} size={size} radius={radius} />}
      {ambiente === 'pasteleria' && <GlazeOverlay />}
    </span>
  );
}

function SelectMark({ on }: { on: boolean }) {
  return (
    <span class={`sel-mark ${on ? 'is-on' : ''}`} aria-hidden="true">
      {on && <Icon name="check" size={16} stroke={3} />}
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
  /** Modo selección: tocar marca/desmarca en lugar de abrir. */
  selected?: boolean;
  onToggle?: (w: Wish) => void;
}

export function WishRow({ w, index, ambiente, draggable, onOpen, onGift, onKeyMove, selected, onToggle }: RowProps) {
  const suggestedBy = w.createdBy !== w.owner ? profileOf(w.createdBy) : null;
  const sum = summaryOf(w);
  const meta = [sum && plural(sum.count, 'pieza', 'piezas'), occasionName(w.occasionId), w.notes].filter(Boolean).join(' · ');
  const price = sum ? sum.price : w.price;
  const selecting = !!onToggle;
  const open = selecting ? () => onToggle(w) : onOpen ? () => onOpen(w) : undefined;
  return (
    <li class={`wrow ${selected ? 'is-selected' : ''}`} data-id={w.id}>
      <span class="wnum" key={`${w.id}-${index}`}>
        {ambiente === 'pixel' ? '' : index + 1}
      </span>
      <button
        type="button"
        class="wrow-main"
        onClick={open}
        disabled={!open}
        aria-pressed={selecting ? !!selected : undefined}
        aria-label={selecting ? `Seleccionar ${w.name}` : onOpen ? `Abrir ${w.name}` : undefined}
      >
        <span class="wthumb-wrap">
          <ItemThumb w={w} size={56} ambiente={ambiente} />
          {ambiente === 'pixel' && <span class="px-tag">#{index + 1}</span>}
        </span>
        <span class="wrow-text">
          <span class="wrow-name">{w.name}</span>
          <span class="wrow-meta">
            <Price cents={price} ambiente={ambiente} />
            {price !== undefined && meta && <span class="sep"> · </span>}
            <span class="wrow-meta-t">{meta}</span>
          </span>
          {w.room ? (
            <span class="wrow-tags">
              <RoomTag room={w.room} />
              {suggestedBy && (
                <span class="wrow-sugg" style={{ color: suggestedBy.accent }}>
                  <Avatar profile={suggestedBy} size={14} />
                  {suggestedBy.name}
                </span>
              )}
            </span>
          ) : (
            suggestedBy && (
              <span class="wrow-sugg" style={{ color: suggestedBy.accent }}>
                <Avatar profile={suggestedBy} size={14} />
                {isHome(w.owner) ? 'Apuntado' : 'Sugerido'} por {suggestedBy.name}
              </span>
            )
          )}
        </span>
      </button>
      {selecting && <SelectMark on={!!selected} />}
      {draggable && !selecting && (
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
      {onGift && !selecting && (
        <button
          type="button"
          class="gift-btn"
          aria-label={`Marcar ${w.name} como ${isHome(w.owner) ? 'conseguido' : 'regalado'}`}
          onClick={(e) => onGift(w, (e.currentTarget as HTMLElement).closest('li') as HTMLElement)}
        >
          <Icon name={isHome(w.owner) ? 'check' : 'gift'} size={18} stroke={isHome(w.owner) ? 2.6 : 2} />
        </button>
      )}
    </li>
  );
}

export function WishTile({ w, index, ambiente, onOpen, onGift, selected, onToggle }: RowProps) {
  const album = ambiente === 'album';
  const sum = summaryOf(w);
  const radius = album ? 2 : ambiente === 'pixel' ? 0 : 14;
  const selecting = !!onToggle;
  const open = selecting ? () => onToggle(w) : onOpen ? () => onOpen(w) : undefined;
  return (
    <li class={`wtile ${selected ? 'is-selected' : ''}`} data-id={w.id}>
      {album && <span class="washi" aria-hidden="true" />}
      <div class="wtile-frame">
        <div class="wtile-img">
          <button
            type="button"
            class="wtile-open"
            onClick={open}
            disabled={!open}
            aria-pressed={selecting ? !!selected : undefined}
            aria-label={selecting ? `Seleccionar ${w.name}` : onOpen ? `Abrir ${w.name}` : w.name}
          >
            {sum ? <PackThumb images={sum.images} radius={radius} /> : <Thumb src={w.imageUrl} radius={radius} />}
            {ambiente === 'pasteleria' && <GlazeOverlay />}
          </button>
          {selecting && <SelectMark on={!!selected} />}
          {!album && (
            <span class="wtile-num" aria-hidden="true" key={`${w.id}-${index}`}>
              {ambiente === 'pixel' ? `#${index + 1}` : index + 1}
            </span>
          )}
          {onGift && !selecting && (
            <button
              type="button"
              class="wtile-gift"
              aria-label={`Marcar ${w.name} como ${isHome(w.owner) ? 'conseguido' : 'regalado'}`}
              onClick={(e) => onGift(w, (e.currentTarget as HTMLElement).closest('li') as HTMLElement)}
            >
              <Icon name={isHome(w.owner) ? 'check' : 'gift'} size={18} stroke={isHome(w.owner) ? 2.6 : 2} />
            </button>
          )}
        </div>
        <p class="wtile-name">{w.name}</p>
        <p class="wtile-price">
          {sum ? (
            <span class="wtile-pieces">
              {plural(sum.count, 'pieza', 'piezas')}
              {sum.price !== undefined && ' · '}
              <Price cents={sum.price} ambiente={ambiente} />
            </span>
          ) : (
            <Price cents={w.price} ambiente={ambiente} />
          )}
          {album && <span class="album-n">nº {index + 1}</span>}
        </p>
        {w.room && (
          <p class="wtile-tags">
            <RoomTag room={w.room} />
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * Lista o cuadrícula. Con `onMove` activa arrastrar para reordenar (SortableJS, táctil).
 * Sortable mueve el DOM; lo revertimos y dejamos que el estado (Firestore) pinte el nuevo orden.
 */
export function WishCollection({ items, view, ambiente, onOpen, onGift, onMove, selected, onToggle }: {
  items: Wish[];
  view: ViewMode;
  ambiente: Ambiente;
  onOpen?: (w: Wish) => void;
  onGift?: (w: Wish, el: HTMLElement) => void;
  onMove?: (from: number, to: number) => void;
  selected?: Set<string>;
  onToggle?: (w: Wish) => void;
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
          selected={selected?.has(w.id)}
          onToggle={onToggle}
          onKeyMove={(from, to) => to < items.length && onMove?.(from, to)}
        />
      ))}
    </ul>
  );
}
