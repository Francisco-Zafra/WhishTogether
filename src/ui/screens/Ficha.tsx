import { useState } from 'preact/hooks';
import type { Ficha as FichaT, FichaColor, FichaList, UserProfile } from '../../types';
import { formatLongDate } from '../../logic/format';
import { updateFicha } from '../../data/users';
import { partner, reportError } from '../../state/store';
import { Avatar, IconButton } from '../components/common';
import { Icon } from '../components/Icon';
import { ViewingBar } from '../components/Shell';

const MAX_LISTS = 12;
const COLORS_ID = 'colors';
// En la ficha del otro, los títulos por defecto se leen en tercera persona.
const THIRD_PERSON: Record<string, string> = { 'No quiero': 'No quiere', 'Ya tengo': 'Ya tiene' };
const titleFor = (title: string, editable: boolean) => (editable ? title : THIRD_PERSON[title] ?? title) || 'Sin título';
const newListId = () => `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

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

function ListRow({ id, label, items, editable, open, onToggle, onRemove, onAdd, isColors, onRename, onDelete }: {
  id: string;
  label: string;
  items: (string | FichaColor)[];
  editable: boolean;
  open: boolean;
  onToggle: () => void;
  onRemove: (i: number) => void;
  onAdd: (v: string, hex?: string) => void;
  isColors: boolean;
  /** Solo en secciones editables (no en Colores). */
  onRename?: (title: string) => void;
  onDelete?: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(label);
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
        {renaming && onRename ? (
          <form
            class="fl-rename grow"
            onSubmit={(e) => {
              e.preventDefault();
              (e.currentTarget.querySelector('input') as HTMLInputElement).blur();
            }}
          >
            <label class="sr-only" for={`title-${id}`}>Nombre de la sección</label>
            <input
              id={`title-${id}`}
              value={title}
              maxLength={30}
              autoFocus
              enterKeyHint="done"
              onInput={(e) => setTitle((e.target as HTMLInputElement).value)}
              onBlur={() => {
                const t = title.trim();
                if (t && t !== label) onRename(t);
                else setTitle(label);
                setRenaming(false);
              }}
            />
          </form>
        ) : (
          <>
            <dt class="fl-label">{label}</dt>
            <span class="grow fl-count">{editable ? '' : items.length === 1 ? '1 elemento' : `${items.length} elementos`}</span>
          </>
        )}
        {editable && onRename && !renaming && (
          <IconButton icon="edit" label={`Renombrar ${label}`} size={36} iconSize={16} onClick={() => { setTitle(label); setRenaming(true); }} />
        )}
        {editable && onDelete && !renaming && (
          <IconButton icon="trash" label={`Quitar la sección ${label}`} size={36} iconSize={16} onClick={onDelete} />
        )}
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
                <label class="sr-only" for={`add-${id}`}>Añadir a {label}</label>
                <input
                  id={`add-${id}`}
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
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const f = profile.ficha;
  const save = (next: FichaT) => updateFicha(profile.uid, next).catch((e) => reportError(e));
  const setList = (id: string, patch: Partial<FichaList>) =>
    save({ ...f, lists: f.lists.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  const deleteList = (l: FichaList) => {
    if (l.items.length > 0 && !confirm(`¿Quitar la sección «${l.title}» y sus ${l.items.length} elementos?`)) return;
    save({ ...f, lists: f.lists.filter((x) => x.id !== l.id) });
    setOpen(null);
  };
  const addList = () => {
    const t = newTitle.trim();
    setAdding(false);
    setNewTitle('');
    if (!t) return;
    const id = newListId();
    save({ ...f, lists: [...f.lists, { id, title: t, items: [] }] });
    setOpen(id);
  };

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
          <ListRow
            id={COLORS_ID}
            label="Colores"
            isColors
            items={f.colors}
            editable={editable}
            open={open === COLORS_ID}
            onToggle={() => setOpen(open === COLORS_ID ? null : COLORS_ID)}
            onRemove={(i) => save({ ...f, colors: f.colors.filter((_, j) => j !== i) })}
            onAdd={(v, hex) => save({ ...f, colors: [...f.colors, { name: v, hex: hex ?? '#888888' }] })}
          />
          {f.lists.map((l) => (
            <ListRow
              key={l.id}
              id={l.id}
              label={titleFor(l.title, editable)}
              isColors={false}
              items={l.items}
              editable={editable}
              open={open === l.id}
              onToggle={() => setOpen(open === l.id ? null : l.id)}
              onRemove={(i) => setList(l.id, { items: l.items.filter((_, j) => j !== i) })}
              onAdd={(v) => setList(l.id, { items: [...l.items, v] })}
              onRename={(title) => setList(l.id, { title })}
              onDelete={() => deleteList(l)}
            />
          ))}
        </dl>
        {editable && f.lists.length < MAX_LISTS && (
          adding ? (
            <form
              class="fl-new"
              onSubmit={(e) => {
                e.preventDefault();
                addList();
              }}
            >
              <label class="sr-only" for="fl-new-title">Nombre de la nueva sección</label>
              <input
                id="fl-new-title"
                placeholder="Nombre: libros, hobbies, comida…"
                value={newTitle}
                maxLength={30}
                autoFocus
                enterKeyHint="done"
                onInput={(e) => setNewTitle((e.target as HTMLInputElement).value)}
                onBlur={addList}
              />
            </form>
          ) : (
            <button type="button" class="fl-add-section" onClick={() => setAdding(true)}>
              <Icon name="plus" size={16} stroke={2.4} /> Añadir sección
            </button>
          )
        )}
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
