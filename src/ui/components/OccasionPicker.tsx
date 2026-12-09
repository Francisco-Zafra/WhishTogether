import { useState } from 'preact/hooks';
import type { Occasion } from '../../types';
import { daysUntil, occasionLabel } from '../../logic/occasions';
import { formatDayMonth, formatMonthShort, plural } from '../../logic/format';
import { Sheet } from './common';
import { Icon } from './Icon';

/** Selector de ocasión: botón + hoja inferior con las ocasiones (en lugar del desplegable nativo). */
export function OccasionPicker({ value, options, labelledBy, onChange, onNew }: {
  value: string;
  options: Occasion[];
  labelledBy: string;
  onChange: (id: string) => void;
  onNew: () => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.id === value);
  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
  };
  return (
    <>
      <button
        type="button"
        class="select-btn"
        aria-haspopup="dialog"
        aria-labelledby={`${labelledBy} occ-current`}
        onClick={() => setOpen(true)}
      >
        <span id="occ-current" class="ellipsis">
          {selected ? `${occasionLabel(selected)} · ${formatDayMonth(selected.date)}` : 'Sin ocasión'}
        </span>
        <Icon name="chevronDown" size={16} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="occ-pick-t">
        <h2 id="occ-pick-t" class="sheet-title">Ocasión</h2>
        <ul class="occ-pick-list" role="listbox" aria-labelledby="occ-pick-t">
          <li role="option" aria-selected={!value}>
            <button type="button" class="occ-row" onClick={() => pick('')}>
              <span class="date-block is-past" aria-hidden="true">
                <Icon name="x" size={18} />
              </span>
              <span class="grow minw0 occ-name">Sin ocasión</span>
              {!value && <span class="accent-text"><Icon name="check" size={20} stroke={2.6} /></span>}
            </button>
          </li>
          {options.map((o) => {
            const d = daysUntil(o.date);
            const when = d < 0 ? 'Ya pasó' : d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : `En ${plural(d, 'día', 'días')}`;
            const on = o.id === value;
            return (
              <li role="option" aria-selected={on} key={o.id}>
                <button type="button" class="occ-row" onClick={() => pick(o.id)}>
                  <span class={`date-block ${d >= 0 && d <= 28 ? 'is-soon' : ''}`} aria-hidden="true">
                    <span class="date-block-d">{o.date.getDate()}</span>
                    <span class="date-block-m">{formatMonthShort(o.date)}</span>
                  </span>
                  <span class="grow minw0">
                    <span class="occ-name">{occasionLabel(o)}</span>
                    <span class="occ-meta">{when}</span>
                  </span>
                  {on && <span class="accent-text"><Icon name="check" size={20} stroke={2.6} /></span>}
                </button>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          class="btn btn--outline occ-pick-new"
          onClick={() => {
            setOpen(false);
            onNew();
          }}
        >
          <Icon name="plus" size={16} stroke={2.4} /> Nueva ocasión
        </button>
      </Sheet>
    </>
  );
}
