import { useState } from 'preact/hooks';
import type { HistoryItem } from '../../types';
import { deriveTheme } from '../../logic/color';
import { formatDayMonth, formatDayMonthYear, formatPrice, fromInputDate, plural, toInputDate } from '../../logic/format';
import { occasionLabel } from '../../logic/occasions';
import { updateDeliveredAt } from '../../data/history';
import { history, homeProfile, me, meUid, occasionById, partner, partnerUid, profileOf, reportError } from '../../state/store';
import { HOME, isHome } from '../../logic/home';
import { Avatar, Empty, SettingsButton, Sheet, Thumb } from '../components/common';
import { Icon } from '../components/Icon';
import { PackThumb } from '../components/WishItems';

type Group = 'year' | 'occasion';

function occOf(h: HistoryItem): string {
  const o = h.occasionId ? occasionById.value.get(h.occasionId) : undefined;
  return h.occasionName ?? (o ? occasionLabel(o) : '');
}

function HistoryRow({ h, pieces, onEditDate }: {
  h: HistoryItem;
  pieces: HistoryItem[];
  onEditDate: (h: HistoryItem) => void;
}) {
  const [open, setOpen] = useState(false);
  const rec = profileOf(h.recipient);
  const giver = profileOf(h.giver);
  const t = deriveTheme(rec.accent);
  const occ = occOf(h);
  const isPackEntry = h.pieceCount !== undefined;
  return (
    <li class={`row hrow ${isPackEntry ? 'hrow--pack' : ''}`}>
      <div class="hrow-main">
      <div class="hthumb">
        <div style={{ '--thumb-bg': t.tint } as Record<string, string>}>
          {isPackEntry ? (
            <PackThumb images={pieces.map((p) => p.imageUrl).filter((u): u is string => !!u).slice(0, 4)} size={48} />
          ) : (
            <Thumb src={h.imageUrl} size={48} />
          )}
        </div>
        <span class="hthumb-av">
          <Avatar profile={rec} size={18} ring />
        </span>
      </div>
      <div class="row-text">
        <p class="row-name">
          {h.name}
          {h.wasSurprise && (
            <span class="was-surprise" title="Era sorpresa">
              <Icon name="gift" size={14} label="Era sorpresa" />
            </span>
          )}
        </p>
        <p class="row-meta">
          {isHome(h.recipient) ? (
            <>
              <span class="strong" style={{ color: t.accentText }}>Para casa</span>
              {h.from ? ` · de ${h.from}` : ''}
            </>
          ) : (
            <>
              <span class="strong" style={{ color: t.accentText }}>Para {rec.name}</span> · de {giver.name}
            </>
          )}
          {occ ? ` · ${occ}` : ''}
        </p>
        {isPackEntry && (
          <button type="button" class="hpack-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            <Icon name="pack" size={13} />
            Pack · {plural(h.pieceCount ?? pieces.length, 'pieza', 'piezas')}
            <Icon name={open ? 'chevronUp' : 'chevronDown'} size={13} />
          </button>
        )}
      </div>
      <button
        type="button"
        class="date-btn"
        aria-label={`Fecha de entrega: ${formatDayMonth(h.deliveredAt)}. Editar`}
        onClick={() => onEditDate(h)}
      >
        {formatDayMonth(h.deliveredAt)}
      </button>
      </div>
      {isPackEntry && open && (
        <ul class="hpack-pieces">
          {pieces.map((p) => (
            <li key={p.id}>
              <Thumb src={p.imageUrl} size={32} radius={8} />
              <span class="grow minw0 ellipsis">{p.name}</span>
              {p.price !== undefined && <span class="muted small">{formatPrice(p.price)}</span>}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function History() {
  const [person, setPerson] = useState<'all' | 'me' | 'partner' | 'home'>('all');
  const [occ, setOcc] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [group, setGroup] = useState<Group>('year');
  const [datesOpen, setDatesOpen] = useState(false);
  const [editing, setEditing] = useState<HistoryItem | null>(null);
  const [editDate, setEditDate] = useState('');

  // Las piezas de un pack regalado van dentro de la entrada del pack.
  const piecesOf = new Map<string, HistoryItem[]>();
  for (const h of history.value) {
    if (!h.packId) continue;
    if (!piecesOf.has(h.packId)) piecesOf.set(h.packId, []);
    piecesOf.get(h.packId)!.push(h);
  }
  for (const l of piecesOf.values()) l.sort((a, b) => (a.pieceIndex ?? 0) - (b.pieceIndex ?? 0));
  const all = history.value.filter((h) => !h.packId).sort((a, b) => b.deliveredAt.getTime() - a.deliveredAt.getTime());
  const occNames = [...new Set(all.map(occOf).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const fromD = fromInputDate(from);
  const toD = fromInputDate(to);
  const list = all.filter((h) => {
    if (person === 'me' && h.recipient !== meUid.value) return false;
    if (person === 'partner' && h.recipient !== partnerUid.value) return false;
    if (person === 'home' && h.recipient !== HOME) return false;
    if (occ !== 'all' && occOf(h) !== occ) return false;
    if (fromD && h.deliveredAt < fromD) return false;
    if (toD && h.deliveredAt > new Date(toD.getTime() + 86399999)) return false;
    return true;
  });

  const groups = new Map<string, HistoryItem[]>();
  for (const h of list) {
    const k = group === 'year' ? String(h.deliveredAt.getFullYear()) : occOf(h) || 'Sin ocasión';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(h);
  }

  const personLabel =
    person === 'all' ? 'Todos'
      : person === 'me' ? `Para ${me.value.name}`
        : person === 'home' ? 'Para casa'
          : `Para ${partner.value.name}`;
  const datesLabel =
    fromD || toD ? [fromD && formatDayMonthYear(fromD), toD && formatDayMonthYear(toD)].filter(Boolean).join(' – ') : 'Fechas';

  return (
    <div class="screen-scroll">
      <header class="hdr">
        <Avatar profile={me.value} size={36} />
        <div class="grow minw0">
          <h1 class="hdr-title">Histórico</h1>
          <p class="hdr-sub">Lo que os habéis regalado</p>
        </div>
        <SettingsButton />
      </header>
      <div class="chips">
        <label class={`chip chip--select ${person !== 'all' ? 'is-on' : ''}`}>
          {personLabel}
          <Icon name="chevronDown" size={14} />
          <select aria-label="Persona" value={person} onChange={(e) => setPerson((e.target as HTMLSelectElement).value as typeof person)}>
            <option value="all">Todos</option>
            <option value="me">Para {me.value.name}</option>
            <option value="partner">Para {partner.value.name}</option>
            <option value="home">Para casa</option>
          </select>
        </label>
        <label class={`chip chip--select ${occ !== 'all' ? 'is-on' : ''}`}>
          {occ === 'all' ? 'Ocasión' : occ}
          <Icon name="chevronDown" size={14} />
          <select aria-label="Ocasión" value={occ} onChange={(e) => setOcc((e.target as HTMLSelectElement).value)}>
            <option value="all">Todas las ocasiones</option>
            {occNames.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <button type="button" class={`chip chip--select ${fromD || toD ? 'is-on' : ''}`} onClick={() => setDatesOpen(true)}>
          {datesLabel}
          <Icon name="chevronDown" size={14} />
        </button>
      </div>
      <div class="groupbar">
        <span class="muted small">Agrupar</span>
        <button type="button" aria-pressed={group === 'year'} onClick={() => setGroup('year')}>Por año</button>
        <button type="button" aria-pressed={group === 'occasion'} onClick={() => setGroup('occasion')}>Por ocasión</button>
        <span class="grow" />
        <span class="legend">
          <Avatar profile={me.value} size={14} />
          <Avatar profile={partner.value} size={14} />
          <Avatar profile={homeProfile} size={14} />
          recibe
        </span>
      </div>
      <main>
        {all.length === 0 ? (
          <Empty icon="clock" title="Aún no hay regalos" text="Cuando marquéis algo como regalado aparecerá aquí, para los dos." />
        ) : list.length === 0 ? (
          <Empty icon="search" title="Nada con estos filtros" />
        ) : (
          [...groups.entries()].map(([k, items]) => (
            <section key={k}>
              <div class="hgroup">
                <h2>{k}</h2>
                <span class="muted small">{plural(items.length, 'regalo', 'regalos')}</span>
              </div>
              <ul class="rows">
                {items.map((h) => (
                  <HistoryRow
                    key={h.id}
                    h={h}
                    pieces={piecesOf.get(h.id) ?? []}
                    onEditDate={(x) => {
                      setEditing(x);
                      setEditDate(toInputDate(x.deliveredAt));
                    }}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </main>

      <Sheet open={datesOpen} onClose={() => setDatesOpen(false)} labelledBy="dates-t">
        <h2 id="dates-t" class="sheet-title">Fechas de entrega</h2>
        <div class="sheet-row">
          <label for="h-from" class="grow strong">Desde</label>
          <input id="h-from" type="date" class="date-input" value={from} onInput={(e) => setFrom((e.target as HTMLInputElement).value)} />
        </div>
        <div class="sheet-row">
          <label for="h-to" class="grow strong">Hasta</label>
          <input id="h-to" type="date" class="date-input" value={to} onInput={(e) => setTo((e.target as HTMLInputElement).value)} />
        </div>
        <div class="sheet-actions">
          <button type="button" class="btn btn--outline" onClick={() => { setFrom(''); setTo(''); setDatesOpen(false); }}>Quitar</button>
          <button type="button" class="btn btn--accent btn--wide" onClick={() => setDatesOpen(false)}>Aplicar</button>
        </div>
      </Sheet>

      <Sheet open={!!editing} onClose={() => setEditing(null)} labelledBy="hd-t">
        {editing && (
          <>
            <div class="sheet-head">
              <Thumb src={editing.imageUrl} size={48} />
              <div class="minw0">
                <h2 id="hd-t" class="sheet-title">Fecha de entrega</h2>
                <p class="sheet-sub ellipsis">{editing.name} · para {isHome(editing.recipient) ? 'casa' : profileOf(editing.recipient).name}</p>
              </div>
            </div>
            <div class="sheet-row">
              <label for="hd-date" class="grow strong">Entregado el</label>
              <input id="hd-date" type="date" class="date-input" value={editDate} onInput={(e) => setEditDate((e.target as HTMLInputElement).value)} />
            </div>
            <div class="sheet-actions">
              <button type="button" class="btn btn--outline" onClick={() => setEditing(null)}>Cancelar</button>
              <button
                type="button"
                class="btn btn--accent btn--wide"
                onClick={() => {
                  const d = fromInputDate(editDate);
                  if (d) {
                    // En un pack, la fecha cambia también en sus piezas.
                    const ids = [editing.id, ...(piecesOf.get(editing.id) ?? []).map((p) => p.id)];
                    for (const id of ids) updateDeliveredAt(id, d).catch((e) => reportError(e));
                  }
                  setEditing(null);
                }}
              >
                Guardar
              </button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}
