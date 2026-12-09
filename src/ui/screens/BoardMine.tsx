import { useMemo, useRef, useState } from 'preact/hooks';
import type { Ambiente, Teaser, UserProfile, ViewMode, Wish } from '../../types';
import { formatDayMonth, plural } from '../../logic/format';
import { deriveTheme } from '../../logic/color';
import { daysUntil, nextOccasion, occasionLabel } from '../../logic/occasions';
import { orderForMove } from '../../logic/order';
import { acceptSuggestion, deleteWish, rebalanceWishes, setWishOrder } from '../../data/wishes';
import {
  me, meUid, occasionById, occasions, partner, reportError, showToast, teasersForMe, wishes,
} from '../../state/store';
import { navigate } from '../../state/router';
import { Avatar, Empty, IconButton, SectionHeader, Thumb, ViewToggle } from '../components/common';
import { Icon } from '../components/Icon';
import { WishCollection, wishMeta } from '../components/WishItems';
import { celebrate, slideDown, slideOut } from '../components/effects';
import { ART, PasteleriaAwning, PasteleriaShelf, PixelCountdown, Svg, surpriseStripTitle } from '../ambientes/Decor';

type SortMode = 'mine' | 'recent' | 'priceAsc' | 'priceDesc';
const SORTS: { value: SortMode; label: string }[] = [
  { value: 'mine', label: 'Mi orden' },
  { value: 'recent', label: 'Más recientes' },
  { value: 'priceAsc', label: 'Precio ↑' },
  { value: 'priceDesc', label: 'Precio ↓' },
];

export function BoardHeader({ profile, title, subtitle, addFor }: {
  profile: UserProfile;
  title: string;
  subtitle: preact.ComponentChildren;
  addFor: 'me' | 'partner';
}) {
  return (
    <header class="hdr">
      <Avatar profile={profile} size={36} class="hdr-av" />
      <div class="grow minw0">
        <h1 class="hdr-title board-title">{title}</h1>
        <p class="hdr-sub">{subtitle}</p>
      </div>
      <a
        href={`#/nuevo?para=${addFor}`}
        class="btn-add"
        aria-label={addFor === 'me' ? 'Añadir deseo' : `Añadir algo para ${partner.value.name}`}
        onClick={(e) => {
          e.preventDefault();
          navigate(`/nuevo?para=${addFor}`, { transition: true });
        }}
      >
        {profile.ambiente === 'pixel' ? <Svg src={ART.mas} size={18} /> : <Icon name="plus" size={22} stroke={2.5} />}
      </a>
    </header>
  );
}

function NextOccasionLine({ ambiente }: { ambiente: Ambiente }) {
  const next = nextOccasion(occasions.value);
  if (!next) return <>Añade una ocasión en Ajustes</>;
  const d = daysUntil(next.date);
  if (ambiente === 'pixel') {
    return (
      <span class="px-countdown">
        <span class="px-occ">{next.name.toUpperCase()}</span>
        <PixelCountdown days={d} />
        <span class="px-days">{d} d</span>
      </span>
    );
  }
  if (d === 0) return <>Hoy es <strong class="accent-text">{next.name}</strong></>;
  return (
    <>
      Faltan <strong class="accent-text">{plural(d, 'día', 'días')}</strong> para {next.name} · {formatDayMonth(next.date)}
    </>
  );
}

export function SurpriseStrip({ teasers, ambiente }: { teasers: Teaser[]; ambiente: Ambiente }) {
  const sorted = [...teasers].sort((a, b) => a.expectedDate.getTime() - b.expectedDate.getTime());
  const first = sorted[0];
  const occ = first.occasionId ? occasionById.value.get(first.occasionId) : undefined;
  const occName = occ ? occasionLabel(occ) : 'sin ocasión';
  const ready = sorted.some((t) => daysUntil(t.expectedDate) <= 0);
  const more = sorted.length - 1;
  const title = surpriseStripTitle(ambiente, sorted.length, occName);
  const sub =
    ambiente === 'pixel'
      ? `El próximo se abre en ${occ?.name ?? 'su día'} · ${formatDayMonth(first.expectedDate)}`
      : ambiente === 'fiesta' || ambiente === 'pasteleria'
        ? `La próxima, para ${occ?.name ?? 'su día'} · ${formatDayMonth(first.expectedDate)}`
        : `Prevista el ${formatDayMonth(first.expectedDate)}${more > 0 ? ` · y ${more} más` : ''}`;
  const g = deriveTheme(partner.value.accent);
  const vars = { '--g': g.accent, '--g-tint': g.tint, '--g-text': g.accentText, '--g-strong': g.accentStrong };
  return (
    <div class={`strip ${ready ? 'strip--ready' : ''}`} style={vars as Record<string, string>}>
      {ambiente === 'fiesta' && (
        <>
          <span class="strip-confetti" style={{ left: 250, top: 8, width: 8, height: 4, background: '#E9B949', transform: 'rotate(30deg)' }} />
          <span class="strip-confetti" style={{ left: 280, top: 40, width: 6, height: 6, background: '#FFFFFF' }} />
          <span class="strip-confetti" style={{ left: 220, top: 46, width: 7, height: 3, background: '#F09A86', transform: 'rotate(-30deg)' }} />
          <span class="strip-confetti" style={{ left: 300, top: 14, width: 5, height: 5, background: '#F09A86' }} />
        </>
      )}
      {ambiente === 'pixel' ? (
        <Svg src={ART.cofre} w={41} h={31} />
      ) : ambiente === 'fiesta' || ambiente === 'pasteleria' || ambiente === 'acuarela' ? (
        <span class="strip-ic" aria-hidden="true">
          <Icon name={ambiente === 'pasteleria' ? 'cake' : 'gift'} size={ambiente === 'acuarela' ? 20 : 22} />
        </span>
      ) : (
        <div class="strip-stack" aria-hidden="true">
          <span class="s1" />
          <span class="s2" />
          <span class="s3">
            <Icon name="gift" size={18} />
          </span>
        </div>
      )}
      <div class="grow minw0">
        <p class="strip-t">{title}</p>
        <p class="strip-s">{sub}</p>
      </div>
      {(ambiente === 'limpio' || ambiente === 'album' || ambiente === 'pasteleria') && (
        <span class="strip-n" aria-label={plural(sorted.length, 'sorpresa', 'sorpresas')}>
          {sorted.length}
        </span>
      )}
    </div>
  );
}

function sortWishes(list: Wish[], mode: SortMode): Wish[] {
  const l = [...list];
  switch (mode) {
    case 'recent':
      return l.sort((a, b) => (b.createdAt?.getTime() ?? Date.now()) - (a.createdAt?.getTime() ?? Date.now()));
    case 'priceAsc':
      return l.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    case 'priceDesc':
      return l.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    default:
      return l.sort((a, b) => a.order - b.order);
  }
}

/** `preview`: pinta el tablero con otra personalización (vista previa de ambiente). */
export function BoardMine({ preview }: { preview?: UserProfile } = {}) {
  const profile = preview ?? me.value;
  const uid = meUid.value;
  const amb = profile.ambiente;
  const [view, setView] = useState<ViewMode>(profile.defaultView);
  const [sort, setSort] = useState<SortMode>('mine');
  const [filter, setFilter] = useState<string>('all');
  const sugRefs = useRef<Record<string, HTMLLIElement | null>>({});

  const mine = useMemo(
    () => wishes.value.filter((w) => w.owner === uid && w.status === 'active').sort((a, b) => a.order - b.order),
    [wishes.value, uid],
  );
  const suggestions = wishes.value
    .filter((w) => w.owner === uid && w.status === 'pending')
    .sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));

  const usedOccasions = useMemo(() => {
    const ids = new Set(mine.map((w) => w.occasionId).filter(Boolean) as string[]);
    return occasions.value.filter((o) => ids.has(o.id)).sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [mine, occasions.value]);
  const hasNoOcc = mine.some((w) => !w.occasionId);

  const filtered = filter === 'all' ? mine : mine.filter((w) => (filter === 'none' ? !w.occasionId : w.occasionId === filter));
  const shown = sortWishes(filtered, sort);
  const canDrag = sort === 'mine' && filter === 'all';

  const onMove = (from: number, to: number) => {
    const moved = shown[from];
    const { order, rebalance } = orderForMove(shown.map((w) => w.order), from, to);
    const fail = (e: unknown) => reportError(e, 'No se ha podido reordenar');
    if (rebalance) {
      const ids = shown.map((w) => w.id);
      ids.splice(from, 1);
      ids.splice(to, 0, moved.id);
      rebalanceWishes(ids).catch(fail);
    } else {
      setWishOrder(moved.id, order).catch(fail);
    }
  };

  const accept = async (w: Wish) => {
    await slideDown(sugRefs.current[w.id]);
    acceptSuggestion(w, mine.map((x) => x.order)).catch((e) => reportError(e));
    celebrate(amb, 'accept', w.name);
    showToast(`${w.name} añadido al final de tu lista`);
  };
  const discard = async (w: Wish) => {
    await slideOut(sugRefs.current[w.id], 1);
    deleteWish(w.id).catch((e) => reportError(e));
    showToast('Sugerencia descartada');
  };

  const listTitle = amb === 'pixel' ? 'INVENTARIO' : null;

  return (
    <div class="board">
      {amb === 'pasteleria' && <PasteleriaAwning />}
      <BoardHeader profile={profile} title="Mis deseos" subtitle={<NextOccasionLine ambiente={amb} />} addFor="me" />
      <main class="board-main">
        {teasersForMe.value.length > 0 && <SurpriseStrip teasers={teasersForMe.value} ambiente={amb} />}

        {suggestions.length > 0 && (
          <section class="section">
            <SectionHeader title={`Sugerencias de ${partner.value.name} · ${suggestions.length}`} />
            <ul class="rows">
              {suggestions.map((w) => (
                <li class="row" key={w.id} ref={(el) => {
                  sugRefs.current[w.id] = el;
                }}>
                  <Thumb src={w.imageUrl} size={48} />
                  <div class="row-text">
                    <p class="row-name">{w.name}</p>
                    <p class="row-meta">{wishMeta(w, false) || 'Sin precio'}</p>
                  </div>
                  <IconButton icon="x" label={`Descartar ${w.name}`} variant="outline" onClick={() => discard(w)} />
                  <IconButton icon="check" label={`Aceptar ${w.name}`} variant="accent" stroke={2.6} onClick={() => accept(w)} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section class={`section ${suggestions.length || teasersForMe.value.length ? 'section--band' : ''} list-section`}>
          <div class="listbar">
            {listTitle ? (
              <h2 class="px-h">
                {listTitle} <span class="px-count">· {mine.length}</span>
              </h2>
            ) : (
              <label class="sort-btn">
                <Icon name="sort" size={16} />
                <span>{SORTS.find((s) => s.value === sort)?.label}</span>
                <Icon name="chevronDown" size={14} />
                <select
                  aria-label="Ordenar"
                  value={sort}
                  onChange={(e) => setSort((e.target as HTMLSelectElement).value as SortMode)}
                >
                  {SORTS.map((s) => (
                    <option value={s.value} key={s.value}>{s.label}</option>
                  ))}
                </select>
              </label>
            )}
            <span class="grow" />
            <ViewToggle value={view} onChange={setView} />
          </div>
          {(usedOccasions.length > 0 || hasNoOcc) && mine.length > 0 && (
            <div role="group" aria-label="Filtrar por ocasión" class="chips">
              <button type="button" class="chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Todas</button>
              {usedOccasions.map((o) => (
                <button type="button" class="chip" key={o.id} aria-pressed={filter === o.id} onClick={() => setFilter(o.id)}>
                  {occasionLabel(o)}
                </button>
              ))}
              {hasNoOcc && usedOccasions.length > 0 && (
                <button type="button" class="chip" aria-pressed={filter === 'none'} onClick={() => setFilter('none')}>Sin ocasión</button>
              )}
            </div>
          )}
          {mine.length > 0 && (
            <p class="hint">
              <Icon name="grip" size={14} stroke={2.4} />
              {canDrag ? 'Arriba lo que más quieres. Arrastra para reordenar.' : 'Elige «Mi orden» y «Todas» para reordenar.'}
            </p>
          )}
          {mine.length === 0 ? (
            <Empty title="Tu lista está vacía" text="Añade lo primero que te haga ilusión. Arriba irá lo que más quieres.">
              <button type="button" class="btn btn--accent" onClick={() => navigate('/nuevo?para=me', { transition: true })}>
                <Icon name="plus" size={18} stroke={2.4} /> Añadir deseo
              </button>
            </Empty>
          ) : shown.length === 0 ? (
            <Empty icon="search" title="Nada con este filtro" />
          ) : (
            <div class="vitrina">
              <WishCollection
                items={shown}
                view={view}
                ambiente={amb}
                onOpen={(w) => navigate(`/editar/deseo/${w.id}`, { transition: true })}
                onMove={canDrag ? onMove : undefined}
              />
            </div>
          )}
        </section>
      </main>
      {amb === 'pasteleria' && <PasteleriaShelf />}
    </div>
  );
}
