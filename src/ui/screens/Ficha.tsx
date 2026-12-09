import { useState } from 'preact/hooks';
import type { Ficha as FichaT, FichaColor, UserProfile } from '../../types';
import { formatLongDate } from '../../logic/format';
import { updateFicha } from '../../data/users';
import { partner, reportError } from '../../state/store';
import { Avatar } from '../components/common';
import { Icon } from '../components/Icon';
import { ViewingBar } from '../components/Shell';

type ListKey = 'colors' | 'brands' | 'dontWant' | 'alreadyHave';
// label: en mi ficha; other: en la del otro (tercera persona).
const LISTS: { key: ListKey; label: string; other: string }[] = [
  { key: 'colors', label: 'Colores', other: 'Colores' },
  { key: 'brands', label: 'Marcas', other: 'Marcas' },
  { key: 'dontWant', label: 'No quiero', other: 'No quiere' },
  { key: 'alreadyHave', label: 'Ya tengo', other: 'Ya tiene' },
];
const SIZES: { key: keyof FichaT['sizes']; label: string }[] = [
  { key: 'ropa', label: 'Ropa' },
  { key: 'calzado', label: 'Calzado' },
  { key: 'anillo', label: 'Anillo' },
];

function Swatch({ hex }: { hex: string }) {
  return <span class="swatch" style={{ background: hex }} aria-hidden="true" />;
}

function SizeCell({ label, value, editable, onSave }: {
  label: string;
  value: string;
  editable: boolean;
  onSave: (v: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  if (editing) {
    return (
      <form
        class="size-cell"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(draft.trim());
          setEditing(false);
        }}
      >
        <label class="size-l" for={`size-${label}`}>{label}</label>
        <input
          id={`size-${label}`}
          class="size-input"
          value={draft}
          maxLength={12}
          autoFocus
          onInput={(e) => setDraft((e.target as HTMLInputElement).value)}
          onBlur={() => {
            onSave(draft.trim());
            setEditing(false);
          }}
        />
      </form>
    );
  }
  return (
    <button
      type="button"
      class="size-cell"
      disabled={!editable}
      aria-label={`${label}: ${value || 'sin indicar'}${editable ? '. Editar' : ''}`}
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
    >
      <span class="size-l">{label}</span>
      <span class={`size-v ${value ? '' : 'is-empty'}`}>{value || '—'}</span>
    </button>
  );
}

function ListRow({ label, items, editable, open, onToggle, onRemove, onAdd, isColors }: {
  label: string;
  items: (string | FichaColor)[];
  editable: boolean;
  open: boolean;
  onToggle: () => void;
  onRemove: (i: number) => void;
  onAdd: (v: string, hex?: string) => void;
  isColors: boolean;
}) {
  const [draft, setDraft] = useState('');
  const [hex, setHex] = useState('#6B7A3A');
  const name = (x: string | FichaColor) => (typeof x === 'string' ? x : x.name);
  const preview = items.slice(0, 3);
  const extra = items.length - preview.length;

  if (!open) {
    return (
      <div class="fl-row">
        <dt class="fl-label">{label}</dt>
        <dd class="fl-dd">
          <button type="button" class="fl-btn" aria-expanded="false" aria-label={`${label}: ver todo${editable ? ' y editar' : ''}`} onClick={onToggle}>
            <span class="fl-preview">
              {items.length === 0 ? (
                <span class="muted">{editable ? 'Añadir' : 'Sin indicar'}</span>
              ) : (
                preview.map((x, i) => (
                  <span key={i}>
                    {typeof x !== 'string' && <Swatch hex={x.hex} />}
                    {name(x)}
                    {i < preview.length - 1 ? ', ' : ''}
                  </span>
                ))
              )}
            </span>
            {extra > 0 && <span class="fl-more">+{extra}</span>}
            <span class="muted"><Icon name="chevronDown" size={16} /></span>
          </button>
        </dd>
      </div>
    );
  }

  return (
    <div class="fl-row fl-row--open">
      <div class="fl-open-head">
        <dt class="fl-label">{label}</dt>
        <span class="grow fl-count">{items.length === 1 ? '1 elemento' : `${items.length} elementos`}</span>
        <button type="button" class="fl-less" aria-expanded="true" onClick={onToggle}>
          Ver menos <Icon name="chevronUp" size={16} />
        </button>
      </div>
      <dd class="fl-dd">
        <ul class="fl-chips">
          {items.map((x, i) => (
            <li class="fl-chip" key={`${name(x)}-${i}`}>
              {typeof x !== 'string' && <Swatch hex={x.hex} />}
              {name(x)}
              {editable && (
                <button type="button" aria-label={`Quitar ${name(x)}`} onClick={() => onRemove(i)}>
                  <Icon name="x" size={14} />
                </button>
              )}
            </li>
          ))}
          {editable && (
            <li class="fl-chip fl-chip--add">
              {isColors ? (
                <label class="fl-color" title="Elegir color">
                  <span class="sr-only">Color</span>
                  <input type="color" value={hex} onInput={(e) => setHex((e.target as HTMLInputElement).value)} />
                  <Swatch hex={hex} />
                </label>
              ) : (
                <Icon name="plus" size={14} />
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = draft.trim();
                  if (!v) return;
                  onAdd(v, isColors ? hex.toUpperCase() : undefined);
                  setDraft('');
                }}
              >
                <label class="sr-only" for={`add-${label}`}>Añadir a {label}</label>
                <input
                  id={`add-${label}`}
                  type="text"
                  placeholder="Añadir"
                  value={draft}
                  maxLength={60}
                  enterKeyHint="done"
                  onInput={(e) => setDraft((e.target as HTMLInputElement).value)}
                />
              </form>
            </li>
          )}
        </ul>
        {!editable && items.length === 0 && <p class="muted fl-empty">Aún no ha indicado nada.</p>}
      </dd>
    </div>
  );
}

export function FichaView({ profile, editable }: { profile: UserProfile; editable: boolean }) {
  const [open, setOpen] = useState<ListKey | null>(null);
  const f = profile.ficha;
  const save = (next: FichaT) => updateFicha(profile.uid, next).catch((e) => reportError(e));

  return (
    <div class="ficha-screen">
      {!editable && <ViewingBar name={profile.name} what="la ficha" />}
      <header class="hdr">
        <Avatar profile={profile} size={36} />
        <div class="grow minw0">
          <h1 class="hdr-title board-title">{editable ? 'Mi ficha' : `Ficha de ${profile.name}`}</h1>
          <p class="hdr-sub">{editable ? 'Para que acierten contigo' : 'Tallas y gustos'}</p>
        </div>
      </header>
      <article class="carnet">
        <div class="carnet-head">
          <div class="grow minw0">
            <p class="carnet-kicker">Carnet de gustos</p>
            <h2 class="carnet-name">{profile.name}</h2>
          </div>
          <Avatar profile={{ ...profile, accent: 'rgba(255,255,255,0.2)' }} size={48} ring class="carnet-av" />
        </div>
        <div class="sizes">
          {SIZES.map((s) => (
            <SizeCell
              key={s.key}
              label={s.label}
              value={f.sizes[s.key]}
              editable={editable}
              onSave={(v) => v !== f.sizes[s.key] && save({ ...f, sizes: { ...f.sizes, [s.key]: v } })}
            />
          ))}
        </div>
        <dl class="fl">
          {LISTS.map((l) => (
            <ListRow
              key={l.key}
              label={editable ? l.label : l.other}
              isColors={l.key === 'colors'}
              items={f[l.key] as (string | FichaColor)[]}
              editable={editable}
              open={open === l.key}
              onToggle={() => setOpen(open === l.key ? null : l.key)}
              onRemove={(i) => {
                const arr = [...(f[l.key] as unknown[])];
                arr.splice(i, 1);
                save({ ...f, [l.key]: arr });
              }}
              onAdd={(v, hex) => {
                const item = l.key === 'colors' ? { name: v, hex: hex ?? '#888888' } : v;
                save({ ...f, [l.key]: [...(f[l.key] as unknown[]), item] });
              }}
            />
          ))}
        </dl>
      </article>
      <p class="carnet-foot">
        {editable
          ? `Toca cualquier dato para verlo entero y editarlo. ${partner.value.name} lo ve al girar.`
          : `Toca una fila para ver la lista entera. Solo ${profile.name} puede editarla.`}
        {f.updatedAt && ` Actualizado el ${formatLongDate(f.updatedAt)}.`}
      </p>
    </div>
  );
}
