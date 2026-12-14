import { useMemo, useRef, useState } from 'preact/hooks';
import type { Ambiente, Teaser, UserProfile, ViewMode, Wish } from '../../types';
import { formatDayMonth, formatPrice, plural } from '../../logic/format';
import { HOME, homeListText, roomCounts, roomIcon, roomKey, roomVars } from '../../logic/home';
import { CozyHouse } from '../components/Rooms';
import { deriveTheme } from '../../logic/color';
import { daysUntil, nextOccasion, occasionLabel } from '../../logic/occasions';
import { orderForMove } from '../../logic/order';
import { isPack, topLevel } from '../../logic/packs';
import { acceptSuggestion, deleteWish, rebalanceWishes, setWishOrder } from '../../data/wishes';
import { addToPack, createPack } from '../../data/packs';
import {
  homeProfile, me, meUid, occasionById, occasions, packPieces, partner, reportError, showToast, teasersForMe, wishes,
} from '../../state/store';
import { navigate } from '../../state/router';
import { Avatar, Empty, IconButton, SectionHeader, SettingsButton, Thumb, ViewToggle } from '../components/common';
import { openGift } from '../components/GiftSheet';
import { Icon } from '../components/Icon';
import { WishCollection, priceOf, wishMeta } from '../components/WishItems';
import { MAX_PIECES, NewPackSheet, openPack } from '../components/PackSheets';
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
  addFor: 'me' | 'partner' | 'casa';
}) {
  return (
    <header class="hdr">
      <Avatar profile={profile} size={36} class="hdr-av" />
      <div class="grow minw0">
        <h1 class="hdr-title board-title">{title}</h1>
        <p class="hdr-sub">{subtitle}</p>
      </div>
      <SettingsButton />
      <a
        href={`#/nuevo?para=${addFor}`}
        class="btn-add"
        aria-label={
          addFor === 'me' ? 'Añadir deseo' : addFor === 'casa' ? 'Añadir algo para casa' : `Añadir algo para ${partner.value.name}`
        }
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
      return l.sort((a, b) => (priceOf(a) ?? Infinity) - (priceOf(b) ?? Infinity));
    case 'priceDesc':
      return l.sort((a, b) => (priceOf(b) ?? -1) - (priceOf(a) ?? -1));
    default:
      return l.sort((a, b) => a.order - b.order);
  }
}

/**
 * `preview`: pinta el tablero con otra personalización (vista previa de ambiente).
 * `home`: la lista común de casa (la ordenan, editan y consiguen los dos).
 */
export function BoardMine({ preview, home = false }: { preview?: UserProfile; home?: boolean } = {}) {
  const profile = home ? homeProfile : preview ?? me.value;
  const uid = meUid.value;
  const owner = home ? HOME : uid;
  const sorts = home ? SORTS.map((s) => (s.value === 'mine' ? { ...s, label: 'Nuestro orden' } : s)) : SORTS;
  const teasers = home ? [] : teasersForMe.value;
  const amb = profile.ambiente;
  const [view, setView] = useState<ViewMode>(profile.defaultView);
  const [sort, setSort] = useState<SortMode>('mine');
  const [filter, setFilter] = useState<string>('all');
  const sugRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [naming, setNaming] = useState(false);

  // Las piezas de un pack no salen sueltas: van dentro de su pack.
  const mine = useMemo(
    () => topLevel(wishes.value.filter((w) => w.owner === owner && w.status === 'active')).sort((a, b) => a.order - b.order),
    [wishes.value, owner],
  );
  const suggestions = wishes.value
    .filter((w) => !home && w.owner === uid && w.status === 'pending')
    .sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));

  const usedOccasions = useMemo(() => {
    const ids = new Set(mine.map((w) => w.occasionId).filter(Boolean) as string[]);
    return occasions.value.filter((o) => ids.has(o.id)).sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [mine, occasions.value]);
  const hasNoOcc = mine.some((w) => !w.occasionId);

  // En casa se filtra por habitación; en mi lista, por ocasión.
  const rooms = useMemo(() => (home ? roomCounts(mine) : []), [home, mine]);
  const hasNoRoom = home && mine.some((w) => !w.room);
  const inFilter = (w: Wish) =>
    home
      ? filter === 'none' ? !w.room : !!w.room && roomKey(w.room) === roomKey(filter)
      : filter === 'none' ? !w.occasionId : w.occasionId === filter;
  const filtered = filter === 'all' ? mine : mine.filter(inFilter);
  const shown = sortWishes(filtered, sort);
  const canDrag = sort === 'mine' && filter === 'all' && !selecting;

  const chosen = mine.filter((w) => sel.has(w.id));
  const chosenPacks = chosen.filter(isPack);
  const targetPack = chosenPacks.length === 1 ? chosenPacks[0] : undefined;
  const loose = chosen.filter((w) => !isPack(w));
  const canJoin = chosenPacks.length <= 1 && loose.length >= (targetPack ? 1 : 2);
  const joinLabel = targetPack ? `Añadir a «${targetPack.name}»` : 'Juntar en un pack';

  const stopSelecting = () => {
    setSelecting(false);
    setSel(new Set());
  };
  const toggle = (w: Wish) => {
    const next = new Set(sel);
    if (next.has(w.id)) next.delete(w.id);
    else next.add(w.id);
    setSel(next);
  };
  const join = () => {
    if (!canJoin) return;
    if (!targetPack) return setNaming(true);
    const current = packPieces.value.get(targetPack.id) ?? [];
    if (current.length + loose.length > MAX_PIECES) return showToast(`Un pack admite hasta ${MAX_PIECES} piezas`);
    addToPack(targetPack, current, loose).catch((e) => reportError(e));
    showToast(`${plural(loose.length, 'deseo añadido', 'deseos añadidos')} a ${targetPack.name}`);
    stopSelecting();
  };
  const create = (name: string) => {
    if (loose.length > MAX_PIECES) return showToast(`Un pack admite hasta ${MAX_PIECES} piezas`);
    createPack(uid, owner, name, loose).catch((e) => reportError(e));
    celebrate(amb, 'add', name);
    showToast(`Pack «${name}» creado`);
    setNaming(false);
    stopSelecting();
  };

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
  // Cabecera de casa: lo que queda (de la habitación filtrada, si hay filtro) y cuánto suma.
  const total = filtered.reduce((s, w) => s + (priceOf(w) ?? 0), 0);
  const roomName = filter === 'all' ? '' : filter === 'none' ? 'Sin habitación' : filter;
  const homeLine = mine.length
    ? `${plural(filtered.length, 'cosa pendiente', 'cosas pendientes')}${total ? ` · ${formatPrice(total)}` : ''}`
    : 'Lo que queremos para nuestra casa';

  const share = async () => {
    const text = homeListText(shown, packPieces.value, filter === 'all' || filter === 'none' ? undefined : filter);
    try {
      if (navigator.share) return void (await navigator.share({ text }));
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('Lista copiada: pégala en WhatsApp');
    } catch {
      showToast('No se ha podido copiar la lista');
    }
  };

  return (
    <div class="board">
      {amb === 'pasteleria' && <PasteleriaAwning />}
      <BoardHeader
        profile={profile}
        title={home ? 'Nuestra casa' : 'Mis deseos'}
        subtitle={home ? homeLine : <NextOccasionLine ambiente={amb} />}
        addFor={home ? 'casa' : 'me'}
      />
      <main class="board-main">
        {teasers.length > 0 && <SurpriseStrip teasers={teasers} ambiente={amb} />}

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

        <section class={`section ${suggestions.length || teasers.length ? 'section--band' : ''} list-section`}>
          <div class="listbar">
            {listTitle ? (
              <h2 class="px-h">
                {listTitle} <span class="px-count">· {mine.length}</span>
              </h2>
            ) : (
              <label class="sort-btn">
                <Icon name="sort" size={16} />
                <span>{sorts.find((s) => s.value === sort)?.label}</span>
                <Icon name="chevronDown" size={14} />
                <select
                  aria-label="Ordenar"
                  value={sort}
                  onChange={(e) => setSort((e.target as HTMLSelectElement).value as SortMode)}
                >
                  {sorts.map((s) => (
                    <option value={s.value} key={s.value}>{s.label}</option>
                  ))}
                </select>
              </label>
            )}
            <span class="grow" />
            {mine.length > 1 && !selecting && (
              <button type="button" class="mini-btn" onClick={() => setSelecting(true)}>
                <Icon name="pack" size={14} />
                Juntar
              </button>
            )}
            <ViewToggle value={view} onChange={setView} />
          </div>
          {home && rooms.length > 0 && (
            <div role="group" aria-label="Filtrar por habitación" class="chips">
              <button type="button" class="chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Todas</button>
              {rooms.map(({ room, count }) => (
                <button type="button" class="chip room-chip" key={room} style={roomVars(room)} aria-pressed={filter === room} onClick={() => setFilter(room)}>
                  <Icon name={roomIcon(room)} size={14} stroke={2.2} />
                  {room}
                  <span class="room-n">{count}</span>
                </button>
              ))}
              {hasNoRoom && (
                <button type="button" class="chip" aria-pressed={filter === 'none'} onClick={() => setFilter('none')}>Sin habitación</button>
              )}
            </div>
          )}
          {!home && (usedOccasions.length > 0 || hasNoOcc) && mine.length > 0 && (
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
          {selecting ? (
            <p class="hint hint--strong">
              <Icon name="pack" size={14} />
              Elige los deseos que van juntos, o un pack y lo que quieras añadirle.
            </p>
          ) : (
            mine.length > 0 && (
              <p class="hint">
                <Icon name="grip" size={14} stroke={2.4} />
                {canDrag
                  ? home
                    ? 'Arriba lo que antes queréis tener. Arrastra para reordenar.'
                    : 'Arriba lo que más quieres. Arrastra para reordenar.'
                  : `Elige «${sorts[0].label}» y «Todas» para reordenar.`}
              </p>
            )
          )}
          {mine.length === 0 ? (
            home ? (
              <Empty
                icon="home"
                title="La lista de casa está vacía"
                text="Apuntad lo que queréis para vuestra casa: muebles, menaje, ideas… Así no se os olvida y sabéis qué decir cuando os pregunten."
              >
                <button type="button" class="btn btn--accent" onClick={() => navigate('/nuevo?para=casa', { transition: true })}>
                  <Icon name="plus" size={18} stroke={2.4} /> Añadir
                </button>
              </Empty>
            ) : (
              <Empty title="Tu lista está vacía" text="Añade lo primero que te haga ilusión. Arriba irá lo que más quieres.">
                <button type="button" class="btn btn--accent" onClick={() => navigate('/nuevo?para=me', { transition: true })}>
                  <Icon name="plus" size={18} stroke={2.4} /> Añadir deseo
                </button>
              </Empty>
            )
          ) : shown.length === 0 ? (
            <Empty icon="search" title="Nada con este filtro" />
          ) : (
            <div class="vitrina">
              <WishCollection
                items={shown}
                view={view}
                ambiente={amb}
                onOpen={(w) => (isPack(w) ? openPack(w) : navigate(`/editar/deseo/${w.id}`, { transition: true }))}
                onMove={canDrag ? onMove : undefined}
                onGift={home ? (w, el) => openGift({ kind: 'wish', item: w, el }) : undefined}
                selected={selecting ? sel : undefined}
                onToggle={selecting ? toggle : undefined}
              />
            </div>
          )}
          {home && shown.length > 0 && !selecting && (
            <div class="home-share">
              <button type="button" class="mini-btn" onClick={share}>
                <Icon name="share" size={14} />
                {roomName && filter !== 'none' ? `Compartir ${roomName}` : 'Compartir la lista'}
              </button>
            </div>
          )}
          {home && mine.length > 0 && !selecting && <CozyHouse />}
        </section>
      </main>
      {selecting && (
        <div class="select-bar" role="region" aria-label="Juntar en un pack">
          <button type="button" class="btn btn--outline" onClick={stopSelecting}>Cancelar</button>
          <button type="button" class="btn btn--accent btn--wide" disabled={!canJoin} onClick={join}>
            <Icon name="pack" size={18} />
            <span class="ellipsis">{chosenPacks.length > 1 ? 'Solo un pack a la vez' : joinLabel}</span>
          </button>
        </div>
      )}
      <NewPackSheet open={naming} count={loose.length} onClose={() => setNaming(false)} onCreate={create} />
      {amb === 'pasteleria' && <PasteleriaShelf />}
    </div>
  );
}
