import { useEffect, useState } from 'preact/hooks';
import type { Occasion } from '../../types';
import { fromInputDate, toInputDate } from '../../logic/format';
import { addOccasion, deleteOccasion, updateOccasion } from '../../data/occasions';
import { meUid, reportError, showToast, wishes } from '../../state/store';
import { Sheet } from './common';
import { Icon } from './Icon';

export function OccasionSheet({ open, editing, onClose, onCreated }: {
  open: boolean;
  editing?: Occasion | null;
  onClose: () => void;
  onCreated?: (id: string) => void;
}) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [yearly, setYearly] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    setErr('');
    setName(editing?.name ?? '');
    setDate(editing ? toInputDate(editing.date) : '');
    setYearly(editing?.yearly ?? true);
  }, [open, editing?.id]);

  const save = (e: Event) => {
    e.preventDefault();
    const d = fromInputDate(date);
    if (!name.trim()) return setErr('Ponle un nombre');
    if (!d) return setErr('Elige una fecha');
    const input = { name: name.trim(), date: d, yearly };
    if (editing) {
      updateOccasion(editing.id, input).catch((x) => reportError(x));
      showToast('Ocasión guardada');
    } else {
      const { id, done } = addOccasion(meUid.value, input);
      done.catch((x) => reportError(x));
      onCreated?.(id);
      showToast('Ocasión creada');
    }
    onClose();
  };

  const remove = () => {
    if (!editing) return;
    const used = wishes.value.filter((w) => w.occasionId === editing.id).length;
    const msg = used
      ? `«${editing.name}» tiene ${used} deseo(s). Seguirán en la lista, pero sin ocasión. ¿Borrarla?`
      : `¿Borrar «${editing.name}»?`;
    if (!confirm(msg)) return;
    deleteOccasion(editing.id).catch((x) => reportError(x));
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} labelledBy="occ-t">
      <form onSubmit={save} class="occ-form">
        <h2 id="occ-t" class="sheet-title">{editing ? 'Editar ocasión' : 'Nueva ocasión'}</h2>
        <div class="field-row">
          <label for="occ-name" class="field-label">Nombre</label>
          <input
            id="occ-name"
            class="field-input"
            type="text"
            value={name}
            maxLength={80}
            placeholder="Reyes, Cumpleaños de…"
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
          />
        </div>
        <div class="field-row">
          <label for="occ-date" class="field-label">Fecha</label>
          <input
            id="occ-date"
            class="field-input date-input"
            type="date"
            value={date}
            onInput={(e) => setDate((e.target as HTMLInputElement).value)}
          />
        </div>
        <label class="field-row switch-row">
          <span class="field-label grow">
            <Icon name="repeat" size={16} /> Se repite cada año
          </span>
          <input type="checkbox" class="switch" checked={yearly} onChange={(e) => setYearly((e.target as HTMLInputElement).checked)} />
        </label>
        {err && <p class="form-err" role="alert">{err}</p>}
        <div class="sheet-actions">
          {editing ? (
            <button type="button" class="btn btn--outline btn--danger" onClick={remove}>Borrar</button>
          ) : (
            <button type="button" class="btn btn--outline" onClick={onClose}>Cancelar</button>
          )}
          <button type="submit" class="btn btn--accent btn--wide">Guardar</button>
        </div>
      </form>
    </Sheet>
  );
}
