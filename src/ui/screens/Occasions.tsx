import { useState } from 'preact/hooks';
import type { Occasion } from '../../types';
import { formatMonthShort, plural } from '../../logic/format';
import { archived, daysUntil, upcoming } from '../../logic/occasions';
import { occasions, partner, surprises, wishes } from '../../state/store';
import { back } from '../../state/router';
import { Empty } from '../components/common';
import { Icon } from '../components/Icon';
import { OccasionSheet } from '../components/OccasionSheet';

function OccasionRow({ o, onOpen, past }: { o: Occasion; onOpen: (o: Occasion) => void; past: boolean }) {
  const d = daysUntil(o.date);
  const nW = wishes.value.filter((w) => w.occasionId === o.id && w.status === 'active').length;
  const nS = surprises.value.filter((s) => s.occasionId === o.id).length; // solo mías
  const soon = !past && d <= 28;
  const when = past ? `Hace ${plural(-d, 'día', 'días')}` : d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : `En ${plural(d, 'día', 'días')}`;
  const counts = [nW ? plural(nW, 'deseo', 'deseos') : 'Sin deseos', nS ? plural(nS, 'sorpresa', 'sorpresas') : ''].filter(Boolean).join(' · ');
  return (
    <li>
      <button type="button" class="occ-row" onClick={() => onOpen(o)}>
        <span class={`date-block ${soon ? 'is-soon' : ''} ${past ? 'is-past' : ''}`}>
          <span class="date-block-d">{o.date.getDate()}</span>
          <span class="date-block-m">{formatMonthShort(o.date)}</span>
        </span>
        <span class="grow minw0">
          <span class="occ-name">
            {o.name}
            {o.yearly && (
              <span class="occ-yearly" title="Se repite cada año">
                <Icon name="repeat" size={14} label="Se repite cada año" />
              </span>
            )}
          </span>
          <span class="occ-meta">
            <strong class={soon ? 'accent-text' : ''}>{when}</strong> · {counts}
          </span>
        </span>
        <span class="muted"><Icon name="chevronRight" size={18} /></span>
      </button>
    </li>
  );
}

export function Occasions() {
  const [tab, setTab] = useState<'next' | 'past'>('next');
  const [sheet, setSheet] = useState<{ open: boolean; editing: Occasion | null }>({ open: false, editing: null });
  const next = upcoming(occasions.value);
  const past = archived(occasions.value);
  const list = tab === 'next' ? next : past;
  const byYear = new Map<number, Occasion[]>();
  for (const o of list) {
    const y = o.date.getFullYear();
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push(o);
  }
  const open = (o: Occasion) => setSheet({ open: true, editing: o });

  return (
    <div class="screen-scroll">
      <header class="hdr hdr--back">
        <button type="button" class="ibtn ibtn--ghost" style={{ width: 44, height: 44 }} aria-label="Volver a Ajustes" onClick={() => back('/ajustes')}>
          <Icon name="chevronLeft" size={22} />
        </button>
        <div class="grow minw0">
          <h1 class="hdr-title hdr-title--sm">Ocasiones</h1>
          <p class="hdr-sub">Compartidas con {partner.value.name}</p>
        </div>
      </header>
      <div class="occ-tabs">
        <div role="tablist" aria-label="Ocasiones" class="tabs">
          <button type="button" role="tab" aria-selected={tab === 'next'} onClick={() => setTab('next')}>
            Próximas · {next.length}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'past'} onClick={() => setTab('past')}>
            <Icon name="archive" size={15} />
            Archivadas · {past.length}
          </button>
        </div>
        <button type="button" class="btn-add btn-add--sm" aria-label="Nueva ocasión" onClick={() => setSheet({ open: true, editing: null })}>
          <Icon name="plus" size={20} stroke={2.5} />
        </button>
      </div>
      <main>
        {list.length === 0 ? (
          <Empty
            icon="calendar"
            title={tab === 'next' ? 'No hay ocasiones próximas' : 'Nada archivado todavía'}
            text={tab === 'next' ? 'Añade cumpleaños, Reyes, aniversarios… para organizar los deseos.' : undefined}
          />
        ) : (
          [...byYear.entries()].map(([y, items]) => (
            <section key={y}>
              <h2 class="year-h">{y}</h2>
              <ul class="rows rows--lined">
                {items.map((o) => (
                  <OccasionRow key={o.id} o={o} onOpen={open} past={tab === 'past'} />
                ))}
              </ul>
            </section>
          ))
        )}
        <p class="footnote">
          <Icon name="archive" size={14} />
          <span>
            Cuando pasa una ocasión se archiva sola y deja de salir al añadir deseos. Si se repite cada año{' '}
            <Icon name="repeat" size={12} />, se crea la del año siguiente.
          </span>
        </p>
      </main>
      <OccasionSheet open={sheet.open} editing={sheet.editing} onClose={() => setSheet({ open: false, editing: null })} />
    </div>
  );
}
