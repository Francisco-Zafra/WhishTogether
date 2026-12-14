import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Surprise, Wish } from '../../types';
import {
  cleanUrl, formatDayMonth, formatPriceInput, fromInputDate, hostOf, parsePriceInput, toInputDate,
} from '../../logic/format';
import { occasionLabel, upcoming } from '../../logic/occasions';
import { duplicateMessage, findDuplicate } from '../../logic/duplicates';
import { parseShared } from '../../logic/share';
import { addWish, deleteWish, updateWish, type WishInput } from '../../data/wishes';
import { addIdea, createSurprise, deleteSurprise, updateSurprise } from '../../data/surprises';
import { imageStore } from '../../data/images';
import {
  homeProfile, ideas, me, meUid, occasionById, occasions, partner, partnerUid, profileOf, reportError, showToast, surprises,
  viewing, wishes,
} from '../../state/store';
import { HOME, isHome, roomOptions } from '../../logic/home';
import { RoomPicker } from '../components/Rooms';
import { back, navigate, route } from '../../state/router';
import { takeSharedPayload } from '../../state/shared';
import { Segmented, Thumb } from '../components/common';
import { Icon, type IconName } from '../components/Icon';
import { OccasionSheet } from '../components/OccasionSheet';
import { OccasionPicker } from '../components/OccasionPicker';
import { dupSourcesFor } from '../components/dups';
import { celebrate } from '../components/effects';
import { themeVars } from '../components/Themed';

type Para = 'me' | 'partner' | 'casa';
type Tipo = 'sugerencia' | 'sorpresa' | 'idea';

const in30Days = () => toInputDate(new Date(Date.now() + 30 * 86400000));

export function Form() {
  const r = route.value;
  const editKind = r.segments[0] === 'editar' ? r.segments[1] : null; // 'deseo' | 'sorpresa'
  const editId = editKind ? r.segments[2] : null;
  const editingWish: Wish | undefined = editKind === 'deseo' ? wishes.value.find((w) => w.id === editId) : undefined;
  const editingSurprise: Surprise | undefined =
    editKind === 'sorpresa' ? surprises.value.find((s) => s.id === editId) : undefined;
  const editing = editingWish ?? editingSurprise;
  const fromIdeaId = r.params.get('idea') ?? undefined;
  // Nueva pieza de un pack (?pack=id) o edición de una pieza: el pack al que pertenece.
  const packId = editingWish?.packId ?? (editing ? undefined : r.params.get('pack') ?? undefined);
  const inPack = packId ? wishes.value.find((w) => w.id === packId && w.kind === 'pack') : undefined;
  const fromIdea = fromIdeaId ? ideas.value.find((i) => i.id === fromIdeaId) : undefined;

  const [para, setPara] = useState<Para>(() => {
    if (editingWish) return isHome(editingWish.owner) ? 'casa' : editingWish.owner === meUid.value ? 'me' : 'partner';
    if (editingSurprise) return 'partner';
    if (inPack) return isHome(inPack.owner) ? 'casa' : 'me';
    const p = r.params.get('para');
    return p === 'partner' || p === 'casa' ? p : 'me';
  });
  const [tipo, setTipo] = useState<Tipo>(() => {
    if (editingSurprise) return 'sorpresa';
    if (editingWish) return 'sugerencia';
    const t = r.params.get('tipo');
    return t === 'sorpresa' || t === 'idea' ? t : 'sugerencia';
  });
  const [name, setName] = useState(editing?.name ?? fromIdea?.text ?? '');
  const [priceText, setPriceText] = useState(formatPriceInput(editing?.price));
  const [url, setUrl] = useState(editing?.url ?? '');
  const [imageUrl, setImageUrl] = useState(editing?.imageUrl ?? '');
  const [occasionId, setOccasionId] = useState(editing?.occasionId ?? '');
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [room, setRoom] = useState(editingWish?.room ?? '');
  const [expected, setExpected] = useState(
    editingSurprise?.expectedDate ? toInputDate(editingSurprise.expectedDate) : in30Days(),
  );
  const [imgBusy, setImgBusy] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [imgUrlDraft, setImgUrlDraft] = useState('');
  const [sharedFrom, setSharedFrom] = useState<string | null>(null);
  const [occOpen, setOccOpen] = useState(false);
  const [err, setErr] = useState('');
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  // Si el elemento que se editaba desaparece (p. ej. lo aceptaron o se regaló), volvemos.
  const loadedOnce = useRef(Boolean(editing));
  useEffect(() => {
    if (editKind && editing) loadedOnce.current = true;
    if (editKind && !editing && loadedOnce.current) back();
  }, [editing]);

  // Rellenar desde "Compartir".
  useEffect(() => {
    if (r.params.get('shared') !== '1') return;
    void takeSharedPayload().then(async (p) => {
      if (!p) return;
      const d = parseShared(p);
      if (d.name) setName(d.name);
      if (d.url) setUrl(d.url);
      if (d.price !== undefined) setPriceText(formatPriceInput(d.price));
      const host = d.url ? hostOf(d.url) : '';
      setSharedFrom(/amazon|amzn/.test(host) ? 'Rellenado desde un enlace de Amazon' : 'Rellenado desde un enlace compartido');
      if (p.image) await handleBlob(p.image);
      navigate('/nuevo', { replace: true });
    });
  }, []);

  const toPartner = para === 'partner';
  const toHome = para === 'casa';
  const isIdea = toPartner && tipo === 'idea';
  const isSurprise = toPartner && tipo === 'sorpresa';
  const dest = toHome ? homeProfile : toPartner ? partner.value : me.value;
  const occList = upcoming(occasions.value);
  const selectedOcc = occasionId ? occasionById.value.get(occasionId) : undefined;
  // Al editar, la ocasión puede estar ya archivada: la mantenemos en el selector.
  const occOptions = selectedOcc && !occList.includes(selectedOcc) ? [selectedOcc, ...occList] : occList;

  const dup = useMemo(() => {
    if (!toPartner || isIdea || !name.trim()) return null;
    return findDuplicate({ name, url }, dupSourcesFor(partnerUid.value, editingSurprise?.id).filter((s) => s.id !== editingWish?.id));
  }, [toPartner, isIdea, name, url, wishes.value, surprises.value]);

  async function handleBlob(blob: Blob) {
    setImgBusy(true);
    try {
      setImageUrl(await imageStore.save(blob, { uid: meUid.value, purpose: 'item' }));
    } catch (e) {
      reportError(e, 'No se ha podido usar esa imagen');
    } finally {
      setImgBusy(false);
    }
  }

  const onFile = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (f) void handleBlob(f);
  };

  const paste = async () => {
    try {
      if (navigator.clipboard?.read) {
        const items = await navigator.clipboard.read();
        for (const it of items) {
          const type = it.types.find((t) => t.startsWith('image/'));
          if (type) return void (await handleBlob(await it.getType(type)));
        }
      }
      const text = (await navigator.clipboard.readText()).trim();
      if (/^https?:\/\/\S+$/i.test(text)) {
        setImageUrl(text);
        return;
      }
      showToast('No hay ninguna imagen en el portapapeles');
    } catch {
      showToast('No se ha podido leer el portapapeles');
    }
  };

  const search = () => {
    const q = name.trim();
    if (!q) return showToast('Escribe primero el nombre');
    window.open(`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`, '_blank', 'noopener');
  };

  const sources: { icon: IconName; label: string; run: () => void }[] = [
    { icon: 'camera', label: 'Cámara', run: () => camRef.current?.click() },
    { icon: 'image', label: 'Galería', run: () => galRef.current?.click() },
    { icon: 'clipboard', label: 'Pegar', run: paste },
    { icon: 'link', label: 'URL', run: () => setShowUrlInput((v) => !v) },
    { icon: 'search', label: 'Buscar', run: search },
  ];

  const helpLine = () => {
    const p = partner.value.name;
    if (tipo === 'sorpresa') {
      const when = selectedOcc
        ? `${occasionLabel(selectedOcc)} · ${formatDayMonth(selectedOcc.date)}`
        : formatDayMonth(fromInputDate(expected) ?? new Date());
      return `${p} solo verá «Sorpresa · ${when}».`;
    }
    if (tipo === 'idea') return 'Solo para ti. Podrás convertirla en sorpresa cuando quieras.';
    return `${p} la verá como sugerencia y podrá aceptarla o descartarla.`;
  };

  const save = (e?: Event) => {
    e?.preventDefault();
    setErr('');
    const n = name.trim();
    if (!n) return setErr(isIdea ? 'Escribe la idea' : 'Ponle un nombre');
    const price = parsePriceInput(priceText);
    if (!isIdea && priceText.trim() && price === undefined) return setErr('El precio no es válido');
    if (imgBusy) return setErr('Espera a que termine de cargar la imagen');
    const input: WishInput = {
      name: n,
      url: cleanUrl(url) || undefined,
      imageUrl: imageUrl || undefined,
      price,
      occasionId: occasionId || undefined,
      notes: notes.trim() || undefined,
      // La habitación solo va en lo de casa (y no en las piezas: va en su pack).
      room: toHome && !inPack ? room || undefined : undefined,
    };
    const fail = (x: unknown) => reportError(x);
    const uid = meUid.value;
    let msg = 'Guardado';
    if (editingWish) {
      updateWish(editingWish, input).catch(fail);
    } else if (editingSurprise) {
      const exp = selectedOcc?.date ?? fromInputDate(expected) ?? new Date();
      updateSurprise(uid, editingSurprise, { ...input, expectedDate: exp }).catch(fail);
    } else if (inPack) {
      const orders = wishes.value.filter((w) => w.packId === inPack.id).map((w) => w.order);
      addWish(uid, inPack.owner, input, orders, inPack.id).catch(fail);
      msg = `${n} añadido a ${inPack.name}`;
    } else if (toHome) {
      const orders = wishes.value.filter((w) => w.owner === HOME && !w.packId).map((w) => w.order);
      addWish(uid, HOME, input, orders).catch(fail);
      celebrate(homeProfile.ambiente, 'add', n);
      msg = `Apuntado en casa: ${n}`;
    } else if (!toPartner) {
      const orders = wishes.value.filter((w) => w.owner === uid && w.status === 'active' && !w.packId).map((w) => w.order);
      addWish(uid, uid, input, orders).catch(fail);
      celebrate(me.value.ambiente, 'add', n);
      msg = `¡${n} añadido!`;
    } else if (tipo === 'sugerencia') {
      const orders = wishes.value.filter((w) => w.owner === partnerUid.value).map((w) => w.order);
      addWish(uid, partnerUid.value, input, orders).catch(fail);
      msg = `Sugerencia enviada a ${partner.value.name}`;
    } else if (tipo === 'sorpresa') {
      const exp = selectedOcc?.date ?? fromInputDate(expected) ?? new Date();
      createSurprise(uid, partnerUid.value, { ...input, expectedDate: exp }, fromIdea?.id).catch(fail);
      msg = 'Sorpresa guardada. Solo la ves tú';
    } else {
      addIdea(uid, partnerUid.value, n).catch(fail);
      msg = 'Idea apuntada';
    }
    showToast(msg);
    if (toHome) return navigate('/casa', { replace: true });
    viewing.value = toPartner ? 'partner' : 'me';
    navigate('/tablero', { replace: true });
  };

  const remove = () => {
    if (!editing) return;
    if (!confirm(`¿Borrar «${editing.name}»?`)) return;
    if (editingWish) deleteWish(editingWish.id).catch((x) => reportError(x));
    if (editingSurprise) deleteSurprise(meUid.value, editingSurprise).catch((x) => reportError(x));
    showToast('Borrado');
    back();
  };

  if (editKind && !editing) {
    return (
      <div class="form-screen">
        <header class="form-hdr">
          <button type="button" class="ibtn ibtn--ghost" style={{ width: 44, height: 44 }} aria-label="Cerrar" onClick={() => back()}>
            <Icon name="x" size={22} />
          </button>
          <h1 class="form-title">No encontrado</h1>
          <span style={{ width: 44 }} />
        </header>
        <p class="section-empty">Este elemento ya no existe o no tienes acceso.</p>
      </div>
    );
  }

  const isOwnerEditingSuggestion = editingWish && !isHome(editingWish.owner) && editingWish.createdBy !== meUid.value;
  const homeAuthor = editingWish && isHome(editingWish.owner) && editingWish.createdBy !== meUid.value
    ? profileOf(editingWish.createdBy).name
    : null;

  return (
    <div class="form-screen">
      <header class="form-hdr">
        <button type="button" class="ibtn ibtn--ghost" style={{ width: 44, height: 44 }} aria-label="Cerrar" onClick={() => back()}>
          <Icon name="x" size={22} />
        </button>
        <h1 class="form-title">{editing ? 'Editar' : 'Nuevo'}</h1>
        <button type="submit" form="wish-form" class="btn-save" style={themeVars(dest)}>
          Guardar
        </button>
      </header>
      <form id="wish-form" class="form" onSubmit={save} noValidate>
        {sharedFrom && (
          <p class="form-note">
            <Icon name="share" size={14} />
            {sharedFrom}
          </p>
        )}
        {inPack && (
          <p class="form-note">
            <Icon name="pack" size={14} />
            {editing ? `Pieza del pack «${inPack.name}»` : `Nueva pieza del pack «${inPack.name}»`}
          </p>
        )}
        {fromIdea && (
          <p class="form-note">
            <Icon name="idea" size={14} />
            Desde una idea: al guardar, la idea se convierte en sorpresa.
          </p>
        )}

        <div class="form-top">
          {!isIdea && (
            <div class={`form-img ${imgBusy ? 'is-busy' : ''}`}>
              <Thumb src={imageUrl || undefined} size={92} radius={16} label="Imagen" />
              {imageUrl && (
                <button type="button" class="form-img-x" aria-label="Quitar imagen" onClick={() => setImageUrl('')}>
                  <Icon name="x" size={14} stroke={2.6} />
                </button>
              )}
              {imgBusy && <span class="spinner" aria-label="Cargando imagen" />}
            </div>
          )}
          <div class="grow minw0 form-top-fields">
            <label for="f-name" class="field-label">{isIdea ? 'Idea' : 'Nombre'}</label>
            {isIdea ? (
              <textarea
                id="f-name"
                class="input-name"
                rows={3}
                value={name}
                maxLength={500}
                placeholder="Le encantó aquella cerámica…"
                onInput={(e) => setName((e.target as HTMLTextAreaElement).value)}
              />
            ) : (
              <input
                id="f-name"
                class="input-name"
                type="text"
                value={name}
                maxLength={200}
                autoComplete="off"
                placeholder="¿Qué es?"
                onInput={(e) => setName((e.target as HTMLInputElement).value)}
              />
            )}
            {!isIdea && (
              <>
                <label for="f-price" class="field-label mt8">Precio</label>
                <input
                  id="f-price"
                  class="input-price"
                  type="text"
                  inputMode="decimal"
                  placeholder="Opcional"
                  value={priceText}
                  onInput={(e) => setPriceText((e.target as HTMLInputElement).value)}
                  onBlur={() => {
                    const p = parsePriceInput(priceText);
                    if (p !== undefined) setPriceText(formatPriceInput(p));
                  }}
                />
              </>
            )}
          </div>
        </div>

        {dup && (
          <p class={`dup dup--${dup.level} mt10`}>
            <Icon name={dup.level === 'same' ? 'alert' : 'clock'} size={14} />
            <span>{duplicateMessage(dup, partner.value.name)}. Solo lo ves tú.</span>
          </p>
        )}

        {!isIdea && (
          <>
            <div class="img-sources">
              {sources.map((s) => (
                <button type="button" key={s.label} onClick={s.run}>
                  <Icon name={s.icon} size={22} />
                  {s.label}
                </button>
              ))}
              <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
              <input ref={galRef} type="file" accept="image/*" hidden onChange={onFile} />
            </div>
            {showUrlInput && (
              <div class="img-url">
                <label for="f-imgurl" class="sr-only">URL de la imagen</label>
                <input
                  id="f-imgurl"
                  type="url"
                  placeholder="https://… (enlace a la imagen)"
                  value={imgUrlDraft}
                  onInput={(e) => setImgUrlDraft((e.target as HTMLInputElement).value)}
                />
                <button
                  type="button"
                  class="btn btn--sm btn--outline"
                  onClick={() => {
                    const v = imgUrlDraft.trim();
                    if (!/^https?:\/\//i.test(v)) return showToast('Pega un enlace que empiece por https://');
                    setImageUrl(v);
                    setShowUrlInput(false);
                    setImgUrlDraft('');
                  }}
                >
                  Usar
                </button>
              </div>
            )}
          </>
        )}

        <div class="frows">
          {!editing && !inPack && (
            <div class="frow" style={themeVars(dest)}>
              <span class="frow-label">Para</span>
              <div class="grow minw0">
                <Segmented
                  label="Para"
                  value={para}
                  accent
                  onChange={(v) => setPara(v)}
                  options={[
                    { value: 'me', label: 'Para mí' },
                    { value: 'partner', label: `Para ${partner.value.name}` },
                    { value: 'casa', label: 'Casa' },
                  ]}
                />
              </div>
            </div>
          )}
          {toPartner && !editing && (
            <div class="frow frow--col" style={themeVars(partner.value)}>
              <Segmented
                label="Tipo"
                value={tipo}
                accent
                onChange={(v) => setTipo(v)}
                options={[
                  { value: 'sugerencia', label: 'Sugerencia' },
                  { value: 'sorpresa', label: 'Sorpresa' },
                  { value: 'idea', label: 'Idea privada' },
                ]}
              />
              <p class="form-help">
                <Icon name={tipo === 'sugerencia' ? 'info' : 'lock'} size={14} />
                <span>{helpLine()}</span>
              </p>
            </div>
          )}
          {editingSurprise && (
            <div class="frow frow--col">
              <p class="form-help">
                <Icon name="lock" size={14} />
                <span>{helpLine()}</span>
              </p>
            </div>
          )}
          {toHome && !editing && !inPack && (
            <div class="frow frow--col">
              <p class="form-help">
                <Icon name="home" size={14} />
                <span>Va a la lista común de casa: la veis y la editáis los dos.</span>
              </p>
            </div>
          )}
          {toHome && !inPack && (
            <div class="frow frow--col">
              <span class="frow-label" id="room-label">Habitación</span>
              <RoomPicker
                value={room}
                options={roomOptions(wishes.value.filter((w) => w.owner === HOME))}
                labelledBy="room-label"
                onChange={setRoom}
              />
            </div>
          )}
          {homeAuthor && (
            <div class="frow frow--col">
              <p class="form-help">
                <Icon name="info" size={14} />
                <span>Lo apuntó {homeAuthor}.</span>
              </p>
            </div>
          )}
          {isOwnerEditingSuggestion && (
            <div class="frow frow--col">
              <p class="form-help">
                <Icon name="info" size={14} />
                <span>Lo sugirió {partner.value.name}.</span>
              </p>
            </div>
          )}

          {!isIdea && (
            <>
              <div class="frow">
                <label for="f-link" class="frow-label">Enlace</label>
                <div class="grow minw0">
                  <input
                    id="f-link"
                    class="input-link"
                    type="url"
                    inputMode="url"
                    placeholder="Opcional"
                    value={url}
                    onInput={(e) => setUrl((e.target as HTMLInputElement).value)}
                    onBlur={() => setUrl(cleanUrl(url))}
                  />
                </div>
              </div>
              {!inPack && (
              <div class="frow">
                <span class="frow-label" id="occ-label">Ocasión</span>
                <div class="grow minw0 occ-pick">
                  <OccasionPicker
                    value={occasionId}
                    options={occOptions}
                    labelledBy="occ-label"
                    onChange={setOccasionId}
                    onNew={() => setOccOpen(true)}
                  />
                  <button type="button" class="mini-btn" onClick={() => setOccOpen(true)}>
                    <Icon name="plus" size={14} stroke={2.4} />
                    Nueva
                  </button>
                </div>
              </div>
              )}
              {isSurprise && !selectedOcc && (
                <div class="frow">
                  <label for="f-exp" class="frow-label">Prevista</label>
                  <div class="grow minw0">
                    <input
                      id="f-exp"
                      type="date"
                      class="date-input date-input--left"
                      value={expected}
                      onInput={(e) => setExpected((e.target as HTMLInputElement).value)}
                    />
                  </div>
                </div>
              )}
              <div class="frow frow--last frow--top">
                <label for="f-notes" class="frow-label">Notas</label>
                <div class="grow minw0">
                  <textarea
                    id="f-notes"
                    rows={2}
                    maxLength={2000}
                    placeholder="Talla, color, dónde comprarlo…"
                    value={notes}
                    onInput={(e) => setNotes((e.target as HTMLTextAreaElement).value)}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {err && <p class="form-err" role="alert">{err}</p>}

        {editing && (
          <button type="button" class="danger-link" onClick={remove}>
            <Icon name="trash" size={16} />
            {editingSurprise ? 'Borrar sorpresa' : editingWish?.status === 'pending' ? 'Borrar sugerencia' : 'Borrar deseo'}
          </button>
        )}
      </form>
      <OccasionSheet open={occOpen} onClose={() => setOccOpen(false)} onCreated={(id) => setOccasionId(id)} />
    </div>
  );
}
