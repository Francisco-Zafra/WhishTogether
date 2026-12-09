import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { Ambiente, AvatarKind, Background, TitleFont, UserProfile } from '../../types';
import { colorName, PALETTE } from '../../logic/color';
import { initialOf } from '../../logic/format';
import { updateProfile } from '../../data/users';
import { imageStore } from '../../data/images';
import { me, partner, reportError, showToast } from '../../state/store';
import { back } from '../../state/router';
import { Avatar, useLongPress, ViewToggle } from '../components/common';
import { AVATAR_ICONS, Icon } from '../components/Icon';
import { Themed } from '../components/Themed';
import { BoardMine } from './BoardMine';

export const AMBIENTES: { value: Ambiente; label: string }[] = [
  { value: 'limpio', label: 'Limpio' },
  { value: 'album', label: 'Álbum' },
  { value: 'fiesta', label: 'Fiesta' },
  { value: 'pasteleria', label: 'Pastelería' },
  { value: 'pixel', label: 'Pixel' },
  { value: 'acuarela', label: 'Acuarela' },
];
export const BACKGROUNDS: { value: Background; label: string }[] = [
  { value: 'liso', label: 'Liso' },
  { value: 'puntos', label: 'Puntos' },
  { value: 'rayas', label: 'Rayas' },
  { value: 'imagen', label: 'Imagen' },
];
const FONTS: { value: TitleFont; label: string }[] = [
  { value: 'redondeada', label: 'Redondeada' },
  { value: 'elegante', label: 'Elegante' },
  { value: 'mano', label: 'A mano' },
];

function save(patch: Parameters<typeof updateProfile>[1]) {
  updateProfile(me.value.uid, patch).catch((e) => reportError(e));
}

function PRow({ label, value, children, wrap }: { label: preact.ComponentChildren; value?: string; children: preact.ComponentChildren; wrap?: boolean }) {
  return (
    <div class="prow">
      <div class="prow-l">
        <span class="prow-label">{label}</span>
        {value && <span class="prow-value">{value}</span>}
      </div>
      <div class={`prow-c ${wrap ? 'prow-c--wrap' : ''}`}>{children}</div>
    </div>
  );
}

/** Miniatura del ambiente para el chip (estilo del diseño). */
function AmbSwatch({ a }: { a: Ambiente }) {
  const inner: Record<Ambiente, JSX.Element> = {
    limpio: <span class="as-dot" />,
    album: <span class="as-polaroid"><span /></span>,
    fiesta: (
      <>
        <span class="as-conf" style={{ left: 3, top: 4, transform: 'rotate(30deg)' }} />
        <span class="as-conf as-conf--t" style={{ left: 14, top: 3, transform: 'rotate(-20deg)' }} />
        <span class="as-conf" style={{ left: 8, top: 12, transform: 'rotate(70deg)' }} />
        <span class="as-conf" style={{ left: 16, top: 15, transform: 'rotate(-40deg)' }} />
        <span class="as-conf as-conf--t" style={{ left: 4, top: 17, transform: 'rotate(10deg)' }} />
      </>
    ),
    pasteleria: <span class="as-candy" />,
    pixel: (
      <span class="as-pixel">
        <span /><span /><span /><span class="g" />
      </span>
    ),
    acuarela: <span class="as-blob" />,
  };
  return <span class={`amb-sw amb-sw--${a}`} aria-hidden="true">{inner[a]}</span>;
}

function AmbientePreview({ profile, ambiente }: { profile: UserProfile; ambiente: Ambiente }) {
  const p = { ...profile, ambiente };
  return (
    <div class="amb-preview" role="dialog" aria-label={`Vista previa del ambiente ${AMBIENTES.find((a) => a.value === ambiente)?.label}`}>
      <div class="amb-preview-scrim" />
      <div class="amb-preview-card">
        <div class="amb-preview-inner" inert>
          <Themed profile={p} scroll={false}>
            <BoardMine preview={p} />
          </Themed>
        </div>
      </div>
    </div>
  );
}

function AmbChip({ a, selected, onPreview, onPreviewEnd }: {
  a: (typeof AMBIENTES)[number];
  selected: boolean;
  onPreview: (a: Ambiente) => void;
  onPreviewEnd: () => void;
}) {
  const lp = useLongPress(() => onPreview(a.value), onPreviewEnd);
  return (
    <button
      type="button"
      class="amb-chip"
      aria-pressed={selected}
      {...lp.handlers}
      onClick={() => {
        if (lp.wasLong()) return;
        save({ ambiente: a.value });
      }}
    >
      <AmbSwatch a={a.value} />
      {a.label}
    </button>
  );
}

export function Personalize() {
  const p = me.value;
  const other = partner.value;
  const [name, setName] = useState(p.name);
  const [quote, setQuote] = useState(p.quote ?? '');
  const [previewAmb, setPreviewAmb] = useState<Ambiente | null>(null);
  const [busy, setBusy] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const bgRef = useRef<HTMLInputElement>(null);
  const colorRef = useRef<HTMLInputElement>(null);

  useEffect(() => setName(p.name), [p.name]);
  useEffect(() => setQuote(p.quote ?? ''), [p.quote]);

  const isOthers = (hex: string) => hex.toLowerCase() === other.accent.toLowerCase();
  const pickAccent = (hex: string) => {
    if (isOthers(hex)) return showToast(`Ese color lo usa ${other.name}`);
    save({ accent: hex.toUpperCase() });
  };

  const upload = async (file: File, purpose: 'avatar' | 'background') => {
    setBusy(true);
    try {
      const url = await imageStore.save(file, { uid: p.uid, purpose });
      if (purpose === 'avatar') save({ avatar: { kind: 'photo', value: url } });
      else save({ background: 'imagen', backgroundImage: url });
    } catch (e) {
      reportError(e, 'No se ha podido usar esa imagen');
    } finally {
      setBusy(false);
    }
  };

  const setAvatarKind = (k: AvatarKind) => {
    if (k === 'photo') return photoRef.current?.click();
    if (k === 'icon') return save({ avatar: { kind: 'icon', value: p.avatar.kind === 'icon' ? p.avatar.value : 'heart' } });
    save({ avatar: { kind: 'initial' } });
  };

  const commitName = () => {
    const v = name.trim().slice(0, 40);
    if (!v) return setName(p.name);
    if (v !== p.name) save({ name: v });
  };
  const commitQuote = () => {
    const v = quote.trim().slice(0, 140);
    if (v !== (p.quote ?? '')) save({ quote: v || undefined });
  };

  const custom = !PALETTE.some((c) => c.hex.toLowerCase() === p.accent.toLowerCase());
  const avatarLabel = { initial: 'Inicial', photo: 'Foto', icon: 'Icono' }[p.avatar.kind];

  return (
    <div class="screen-scroll personalize">
      <header class="hdr hdr--back">
        <button type="button" class="ibtn ibtn--ghost" style={{ width: 44, height: 44 }} aria-label="Volver a Ajustes" onClick={() => back('/ajustes')}>
          <Icon name="chevronLeft" size={22} />
        </button>
        <div class="grow minw0">
          <h1 class="hdr-title hdr-title--sm">Personalizar</h1>
          <p class="hdr-sub">Así ve {other.name} tu tablero cuando gira</p>
        </div>
      </header>
      <Themed profile={p} scroll={false} decor={false} class="p-preview">
        <div class="p-preview-in" aria-label="Vista previa de tu tablero">
          <Avatar profile={p} size={32} />
          <div class="grow minw0">
            <p class="p-preview-t board-title">Deseos de {p.name}</p>
            {p.quote && <p class="p-preview-q">«{p.quote}»</p>}
          </div>
          <span class="p-preview-l">Vista previa</span>
        </div>
      </Themed>

      <main class="pmain">
        <PRow label="Avatar" value={avatarLabel}>
          <button type="button" class="opt-circle" aria-label="Inicial" aria-pressed={p.avatar.kind === 'initial'} onClick={() => setAvatarKind('initial')}>
            <span class="opt-initial" style={{ background: p.accent }}>{initialOf(p.name)}</span>
          </button>
          <button type="button" class="opt-circle opt-circle--soft" aria-label="Foto" aria-pressed={p.avatar.kind === 'photo'} onClick={() => setAvatarKind('photo')}>
            {p.avatar.kind === 'photo' && p.avatar.value ? <img src={p.avatar.value} alt="" /> : <Icon name="camera" size={18} />}
          </button>
          <button type="button" class="opt-circle opt-circle--tint" aria-label="Icono" aria-pressed={p.avatar.kind === 'icon'} onClick={() => setAvatarKind('icon')}>
            <Icon name={p.avatar.kind === 'icon' && p.avatar.value ? p.avatar.value : 'heart'} size={18} />
          </button>
          {busy && <span class="spinner spinner--sm" aria-label="Subiendo" />}
          <input ref={photoRef} type="file" accept="image/*" hidden onChange={(e) => {
            const f = (e.target as HTMLInputElement).files?.[0];
            (e.target as HTMLInputElement).value = '';
            if (f) void upload(f, 'avatar');
          }} />
        </PRow>
        {p.avatar.kind === 'icon' && (
          <div class="icon-grid" role="group" aria-label="Elige un icono">
            {AVATAR_ICONS.map((ic) => (
              <button type="button" key={ic} aria-label={ic} aria-pressed={p.avatar.value === ic} onClick={() => save({ avatar: { kind: 'icon', value: ic } })}>
                <Icon name={ic} size={18} />
              </button>
            ))}
          </div>
        )}
        <PRow label={<label for="p-name">Nombre</label>}>
          <input
            id="p-name"
            class="p-input"
            type="text"
            value={name}
            maxLength={40}
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
            onBlur={commitName}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        </PRow>
        <PRow label={<label for="p-quote">Frase</label>}>
          <input
            id="p-quote"
            class="p-input p-input--light"
            type="text"
            value={quote}
            maxLength={140}
            placeholder="Opcional"
            onInput={(e) => setQuote((e.target as HTMLInputElement).value)}
            onBlur={commitQuote}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        </PRow>
        <PRow label="Color" value={colorName(p.accent)} wrap>
          {PALETTE.map((c) => {
            const taken = isOthers(c.hex);
            const sel = p.accent.toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                type="button"
                key={c.hex}
                class="swatch-btn"
                style={{ background: c.hex, '--ring': c.hex } as Record<string, string>}
                aria-label={taken ? `${c.name}, en uso por ${other.name}` : c.name}
                aria-pressed={sel}
                disabled={taken}
                onClick={() => pickAccent(c.hex)}
              >
                {sel && <Icon name="check" size={16} stroke={2.6} />}
                {taken && <span class="swatch-taken">{initialOf(other.name)}</span>}
              </button>
            );
          })}
          <button
            type="button"
            class={`swatch-btn swatch-btn--other ${custom ? 'is-custom' : ''}`}
            style={custom ? ({ background: p.accent, '--ring': p.accent } as Record<string, string>) : undefined}
            aria-label="Elegir otro color"
            aria-pressed={custom}
            onClick={() => colorRef.current?.click()}
          >
            {custom ? <Icon name="check" size={16} stroke={2.6} /> : <Icon name="plus" size={16} />}
          </button>
          <input
            ref={colorRef}
            type="color"
            class="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            value={p.accent}
            onChange={(e) => pickAccent((e.target as HTMLInputElement).value)}
          />
        </PRow>
        <PRow label="Ambiente" value={AMBIENTES.find((a) => a.value === p.ambiente)?.label} wrap>
          {AMBIENTES.map((a) => (
            <AmbChip
              key={a.value}
              a={a}
              selected={p.ambiente === a.value}
              onPreview={setPreviewAmb}
              onPreviewEnd={() => setPreviewAmb(null)}
            />
          ))}
          <p class="prow-hint">Mantén pulsado para ver una vista previa</p>
        </PRow>
        <PRow label="Fondo" value={BACKGROUNDS.find((b) => b.value === p.background)?.label}>
          {BACKGROUNDS.map((b) => (
            <button
              type="button"
              key={b.value}
              class={`opt-square bgsw bgsw--${b.value}`}
              aria-label={b.label}
              aria-pressed={p.background === b.value}
              style={b.value === 'imagen' && p.backgroundImage ? { backgroundImage: `url("${p.backgroundImage}")`, backgroundSize: 'cover' } : undefined}
              onClick={() => {
                if (b.value === 'imagen') {
                  if (p.backgroundImage && p.background !== 'imagen') return save({ background: 'imagen' });
                  return bgRef.current?.click();
                }
                save({ background: b.value });
              }}
            >
              {b.value === 'imagen' && !p.backgroundImage && <Icon name="image" size={18} />}
            </button>
          ))}
          <input ref={bgRef} type="file" accept="image/*" hidden onChange={(e) => {
            const f = (e.target as HTMLInputElement).files?.[0];
            (e.target as HTMLInputElement).value = '';
            if (f) void upload(f, 'background');
          }} />
        </PRow>
        <PRow label="Títulos" value={FONTS.find((f) => f.value === p.titleFont)?.label}>
          {FONTS.map((f) => (
            <button
              type="button"
              key={f.value}
              class={`opt-font opt-font--${f.value}`}
              aria-label={f.label}
              aria-pressed={p.titleFont === f.value}
              onClick={() => save({ titleFont: f.value })}
            >
              Aa
            </button>
          ))}
        </PRow>
        <PRow label="Tu lista" value="Al abrir">
          <ViewToggle value={p.defaultView} onChange={(v) => save({ defaultView: v })} />
        </PRow>
      </main>
      {previewAmb && <AmbientePreview profile={p} ambiente={previewAmb} />}
    </div>
  );
}
