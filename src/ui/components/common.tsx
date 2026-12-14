import type { ComponentChildren, CSSProperties } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { UserProfile, ViewMode } from '../../types';
import { initialOf } from '../../logic/format';
import { Icon, type IconName } from './Icon';
import { navigate } from '../../state/router';

export function Avatar({ profile, size = 36, ring = false, class: cls }: {
  profile: Pick<UserProfile, 'name' | 'avatar' | 'accent'>;
  size?: number;
  ring?: boolean;
  class?: string;
}) {
  const style: CSSProperties = {
    width: size,
    height: size,
    background: profile.accent,
    fontSize: Math.max(6, Math.round(size * 0.44)),
    borderWidth: ring ? 2 : 0,
  };
  const { kind, value } = profile.avatar ?? { kind: 'initial' };
  return (
    <span class={`avatar ${ring ? 'avatar--ring' : ''} ${cls ?? ''}`} style={style} aria-hidden="true">
      {kind === 'photo' && value ? (
        <img src={value} alt="" />
      ) : kind === 'icon' && value ? (
        <Icon name={value} size={Math.round(size * 0.55)} stroke={2.2} />
      ) : (
        initialOf(profile.name)
      )}
    </span>
  );
}

export function Thumb({ src, size, radius = 12, class: cls, label = 'Foto' }: {
  src?: string;
  size?: number;
  radius?: number;
  class?: string;
  label?: string;
}) {
  const style: CSSProperties = size ? { width: size, height: size, borderRadius: radius } : { borderRadius: radius };
  return (
    <div class={`thumb ${cls ?? ''}`} style={style}>
      {src ? (
        <img src={src} alt="" loading="lazy" referrerpolicy="no-referrer" />
      ) : (
        <span class="thumb-ph" aria-label={label}>
          <Icon name="gift" size={size ? Math.max(14, Math.round(size * 0.36)) : 22} stroke={1.8} />
        </span>
      )}
    </div>
  );
}

export function SectionHeader({ title, right }: { title: string; right?: ComponentChildren }) {
  return (
    <div class="section-h">
      <h2>{title}</h2>
      <span class="grow" />
      {right}
    </div>
  );
}

export function OnlyYou() {
  return (
    <span class="only-you">
      <Icon name="lock" size={13} />
      Solo tú
    </span>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label, accent = false }: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  accent?: boolean;
}) {
  return (
    <div role="group" aria-label={label} class={`seg ${accent ? 'seg--accent' : ''}`}>
      {options.map((o) => (
        <button type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)} key={o.value}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ViewToggle({ value, onChange }: { value: ViewMode; onChange: (v: ViewMode) => void }) {
  return (
    <div role="group" aria-label="Vista" class="vtoggle">
      <button type="button" aria-label="Vista de lista" aria-pressed={value === 'list'} onClick={() => onChange('list')}>
        <Icon name="list" size={18} />
      </button>
      <button type="button" aria-label="Vista de cuadrícula" aria-pressed={value === 'grid'} onClick={() => onChange('grid')}>
        <Icon name="board" size={18} />
      </button>
    </div>
  );
}

export function IconButton({ icon, label, onClick, variant = 'ghost', size = 40, iconSize = 18, stroke = 2 }: {
  icon: IconName;
  label: string;
  onClick: (e: MouseEvent) => void;
  variant?: 'ghost' | 'outline' | 'accent';
  size?: number;
  iconSize?: number;
  stroke?: number;
}) {
  return (
    <button type="button" class={`ibtn ibtn--${variant}`} style={{ width: size, height: size }} aria-label={label} onClick={onClick}>
      <Icon name={icon} size={iconSize} stroke={stroke} />
    </button>
  );
}

/** Engranaje de la cabecera: Ajustes ya no está en la barra inferior. */
export function SettingsButton() {
  return <IconButton icon="gear" label="Ajustes" size={40} iconSize={21} onClick={() => navigate('/ajustes')} />;
}

/** Hoja inferior modal con fondo oscurecido. */
export function Sheet({ open, onClose, labelledBy, children }: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  children: ComponentChildren;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('input, button, select, textarea');
    first?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.({ preventScroll: true });
    };
  }, [open]);
  if (!open) return null;
  return (
    <div class="sheet-wrap">
      <div class="sheet-scrim" onClick={onClose} aria-hidden="true" />
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby={labelledBy} ref={ref}>
        <span class="sheet-grab" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}

export function Empty({ icon = 'gift', title, text, children }: {
  icon?: IconName;
  title: string;
  text?: string;
  children?: ComponentChildren;
}) {
  return (
    <div class="empty">
      <span class="empty-ic">
        <Icon name={icon} size={24} />
      </span>
      <p class="empty-t">{title}</p>
      {text && <p class="empty-x">{text}</p>}
      {children}
    </div>
  );
}

/** Pulsación larga (500 ms) sin bloquear el toque normal. */
export function useLongPress(onLong: () => void, onEnd: () => void, ms = 500) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fired = useRef(false);
  const start = () => {
    fired.current = false;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      fired.current = true;
      onLong();
    }, ms);
  };
  const end = () => {
    clearTimeout(timer.current);
    if (fired.current) onEnd();
  };
  return {
    handlers: {
      onPointerDown: start,
      onPointerUp: end,
      onPointerCancel: end,
      onPointerLeave: end,
      onContextMenu: (e: Event) => e.preventDefault(),
    },
    /** true si el último gesto fue una pulsación larga (para ignorar el click) */
    wasLong: () => fired.current,
  };
}
