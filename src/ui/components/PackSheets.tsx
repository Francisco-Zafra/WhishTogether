import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import type { Wish } from '../../types';
import { formatPrice, plural } from '../../logic/format';
import { upcoming } from '../../logic/occasions';
import { isPack, packSummary, topLevel } from '../../logic/packs';
import { deletePack, removeFromPack, separatePack, updatePack } from '../../data/packs';
import { occasionById, occasions, packPieces, profileOf, reportError, showToast, wishes } from '../../state/store';
import { themeVars } from './Themed';
import { RoomPicker } from './Rooms';
import { HOME, isHome, roomOptions } from '../../logic/home';
import { navigate } from '../../state/router';
import { IconButton, Sheet, Thumb } from './common';
import { Icon } from './Icon';
import { OccasionPicker } from './OccasionPicker';
import { OccasionSheet } from './OccasionSheet';
import { PackThumb } from './WishItems';

export const MAX_PIECES = 12;

/** Hoja para poner nombre a un pack nuevo. */
export function NewPackSheet({ open, count, onClose, onCreate }: {
  open: boolean;
  count: number;
  onClose: () => void;
  onCreate: (name: string) => void;
}) {
  const [name, setName] = useState('');
  useEffect(() => {
    if (open) setName('');
  }, [open]);
  const submit = (e: Event) => {
    e.preventDefault();
    const n = name.trim();
    if (n) onCreate(n);
  };
  return (
    <Sheet open={open} onClose={onClose} labelledBy="newpack-t">
      <form class="sheet-form" onSubmit={submit}>
        <div class="sheet-head">
          <span class="pack-ic" aria-hidden="true"><Icon name="pack" size={22} /></span>
          <div class="minw0">
            <h2 id="newpack-t" class="sheet-title">Nuevo pack</h2>
            <p class="sheet-sub">Juntas {plural(count, 'deseo', 'deseos')} que van a la vez</p>
          </div>
        </div>
        <label for="newpack-name" class="field-label">Nombre del pack</label>
        <input
          id="newpack-name"
          class="pack-name"
          type="text"
          maxLength={200}
          autoComplete="off"
          placeholder="Kit de Bubble Tea"
          value={name}
          onInput={(e) => setName((e.target as HTMLInputElement).value)}
        />
        <div class="sheet-actions">
          <button type="button" class="btn btn--outline" onClick={onClose}>Cancelar</button>
          <button type="submit" class="btn btn--accent btn--wide" disabled={!name.trim()}>
            <Icon name="pack" size={18} />
            Crear pack
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** Pack abierto por su dueño (id). */
export const packOpen = signal<string | null>(null);

export function openPack(w: Wish) {
  packOpen.value = w.id;
}

/** Siguiente `order` en la lista del dueño tras el pack (para devolver piezas a su sitio). */
function nextOrderAfter(pack: Wish): number | undefined {
  const list = topLevel(wishes.value.filter((w) => w.owner === pack.owner && w.status === 'active')).sort((a, b) => a.order - b.order);
  const i = list.findIndex((w) => w.id === pack.id);
  return i >= 0 ? list[i + 1]?.order : undefined;
}

/** Gestión de un pack propio: nombre, ocasión, piezas, añadir, separar y borrar. */
export function PackSheet() {
  const id = packOpen.value;
  const pack = id ? wishes.value.find((w) => w.id === id && isPack(w)) : undefined;
  const pieces = pack ? packPieces.value.get(pack.id) ?? [] : [];
  const [name, setName] = useState('');
  const [occ, setOcc] = useState('');
  const [room, setRoom] = useState('');
  const [occNew, setOccNew] = useState(false);
  const [renaming, setRenaming] = useState(false);

  useEffect(() => {
    if (pack) {
      setName(pack.name);
      setOcc(pack.occasionId ?? '');
      setRoom(pack.room ?? '');
      setRenaming(false);
    }
  }, [id]);
  // Si el pack desaparece (separado, borrado o regalado) cerramos.
  useEffect(() => {
    if (id && !pack) packOpen.value = null;
  }, [id, pack]);

  const persist = () => {
    if (!pack) return;
    const n = name.trim();
    if ((n && n !== pack.name) || occ !== (pack.occasionId ?? '') || room !== (pack.room ?? '')) {
      updatePack(pack, n || pack.name, occ || undefined, room || undefined).catch((e) => reportError(e));
    }
  };
  const close = () => {
    persist();
    packOpen.value = null;
  };

  const sum = packSummary(pieces);
  const occList = upcoming(occasions.value);
  const selectedOcc = occ ? occasionById.value.get(occ) : undefined;
  const occOptions = selectedOcc && !occList.includes(selectedOcc) ? [selectedOcc, ...occList] : occList;

  const editPiece = (p: Wish) => {
    persist();
    packOpen.value = null;
    navigate(`/editar/deseo/${p.id}`);
  };
  const addPiece = () => {
    if (!pack) return;
    if (pieces.length >= MAX_PIECES) return showToast(`Un pack admite hasta ${MAX_PIECES} piezas`);
    persist();
    packOpen.value = null;
    navigate(`/nuevo?para=me&pack=${pack.id}`);
  };
  const takeOut = (p: Wish) => {
    if (!pack) return;
    removeFromPack(p, pack, nextOrderAfter(pack)).catch((e) => reportError(e));
    showToast(`${p.name} vuelve a la lista`);
  };
  const separate = () => {
    if (!pack) return;
    if (!confirm(`¿Separar «${pack.name}»? Sus piezas vuelven a la lista sueltas.`)) return;
    separatePack(pack, pieces, nextOrderAfter(pack)).catch((e) => reportError(e));
    packOpen.value = null;
    showToast('Pack separado');
  };
  const remove = () => {
    if (!pack) return;
    if (!confirm(`¿Borrar «${pack.name}» y ${plural(pieces.length, 'su pieza', 'sus piezas')}?`)) return;
    deletePack(pack, pieces).catch((e) => reportError(e));
    packOpen.value = null;
    showToast('Pack borrado');
  };

  return (
    <div style={pack ? themeVars(profileOf(pack.owner)) : undefined}>
      <Sheet open={!!pack} onClose={close} labelledBy="pack-t">
        {pack && (
          <>
            <div class="sheet-head">
              <PackThumb images={sum.images} size={56} radius={14} />
              <div class="grow minw0">
                {renaming ? (
                  <input
                    id="pack-name"
                    class="pack-name"
                    type="text"
                    maxLength={200}
                    autoComplete="off"
                    aria-label="Nombre del pack"
                    value={name}
                    ref={(el) => el?.focus()}
                    onInput={(e) => setName((e.target as HTMLInputElement).value)}
                    onKeyDown={(e) => e.key === 'Enter' && setRenaming(false)}
                    onBlur={() => setRenaming(false)}
                  />
                ) : (
                  <h2 id="pack-t" class="sheet-title pack-title">
                    <span class="ellipsis">{name.trim() || pack.name}</span>
                    <IconButton icon="edit" label="Cambiar el nombre" size={32} iconSize={16} onClick={() => setRenaming(true)} />
                  </h2>
                )}
                <p class="sheet-sub">
                  {plural(sum.count, 'pieza', 'piezas')}
                  {sum.price !== undefined && ` · ${formatPrice(sum.price)}`}
                </p>
              </div>
            </div>
            <div class="sheet-row pack-occ">
              <span class="strong" id="pack-occ-l">Ocasión</span>
              <div class="grow minw0 occ-pick">
                <OccasionPicker value={occ} options={occOptions} labelledBy="pack-occ-l" onChange={setOcc} onNew={() => setOccNew(true)} />
              </div>
            </div>
            {isHome(pack.owner) && (
              <div class="sheet-row pack-room">
                <span class="strong" id="pack-room-l">Habitación</span>
                <RoomPicker
                  value={room}
                  options={roomOptions(wishes.value.filter((w) => w.owner === HOME))}
                  labelledBy="pack-room-l"
                  onChange={setRoom}
                />
              </div>
            )}
            {pieces.length === 0 ? (
              <p class="sheet-note">Este pack está vacío. Añade una pieza o bórralo.</p>
            ) : (
              <ul class="pack-pieces">
                {pieces.map((p) => (
                  <li key={p.id}>
                    <Thumb src={p.imageUrl} size={44} />
                    <button type="button" class="row-link grow minw0" onClick={() => editPiece(p)} aria-label={`Editar ${p.name}`}>
                      <span class="row-name">{p.name}</span>
                      <span class="row-meta">{[formatPrice(p.price), p.notes].filter(Boolean).join(' · ') || 'Toca para editar'}</span>
                    </button>
                    <IconButton icon="x" label={`Sacar ${p.name} del pack`} size={36} iconSize={16} onClick={() => takeOut(p)} />
                  </li>
                ))}
              </ul>
            )}
            <button type="button" class="mini-btn pack-add" onClick={addPiece}>
              <Icon name="plus" size={14} stroke={2.4} />
              Añadir pieza
            </button>
            <div class="sheet-actions">
              <button type="button" class="btn btn--outline" onClick={separate} disabled={pieces.length === 0}>Separar</button>
              <button type="button" class="btn btn--accent btn--wide" onClick={close}>Hecho</button>
            </div>
            <button type="button" class="danger-link pack-del" onClick={remove}>
              <Icon name="trash" size={16} />
              Borrar pack
            </button>
          </>
        )}
      </Sheet>
      <OccasionSheet open={occNew} onClose={() => setOccNew(false)} onCreated={(oid) => setOcc(oid)} />
    </div>
  );
}
