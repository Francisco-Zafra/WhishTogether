import type { ComponentChildren } from 'preact';
import { me, partner, toast, viewing } from '../../state/store';
import { navigate, route, tabOf } from '../../state/router';
import { Avatar } from './common';
import { Icon, type IconName } from './Icon';
import { pixelDialog } from './effects';

const TABS: { id: string; label: string; icon: IconName }[] = [
  { id: 'tablero', label: 'Tablero', icon: 'board' },
  { id: 'ficha', label: 'Ficha', icon: 'ficha' },
  { id: 'historico', label: 'Histórico', icon: 'clock' },
  { id: 'ajustes', label: 'Ajustes', icon: 'settings' },
];

export function toggleFlip() {
  const tab = tabOf(route.value);
  viewing.value = viewing.value === 'me' ? 'partner' : 'me';
  if (tab !== 'tablero' && tab !== 'ficha') navigate('/tablero', { replace: true });
}

export function BottomNav() {
  const tab = tabOf(route.value);
  const flipped = viewing.value === 'partner';
  const other = flipped ? me.value : partner.value;
  const renderTab = (t: (typeof TABS)[number]) => {
    const active = tab === t.id || (t.id === 'ajustes' && tab === 'ajustes');
    return (
      <a
        key={t.id}
        href={`#/${t.id}`}
        data-nav={t.id}
        class={`nav-tab ${active ? 'is-active' : ''}`}
        aria-current={active ? 'page' : undefined}
        onClick={(e) => {
          e.preventDefault();
          navigate(`/${t.id}`, { replace: true });
        }}
      >
        <Icon name={t.icon} size={22} stroke={active ? 2.2 : 1.8} />
        <span>{t.label}</span>
      </a>
    );
  };
  return (
    <nav class="nav" aria-label="Navegación principal">
      {renderTab(TABS[0])}
      {renderTab(TABS[1])}
      <button
        type="button"
        class="nav-flip"
        onClick={toggleFlip}
        aria-label={flipped ? 'Girar: volver a tu tablero' : `Girar el tablero y ver el de ${partner.value.name}`}
      >
        <span class="nav-flip-btn">
          <span class={`nav-flip-ic ${flipped ? 'is-flipped' : ''}`}>
            <Icon name="flip" size={20} stroke={2.2} />
          </span>
          <span class="nav-flip-av">
            <Avatar profile={other} size={18} ring />
          </span>
        </span>
        <span>Girar</span>
      </button>
      {renderTab(TABS[2])}
      {renderTab(TABS[3])}
    </nav>
  );
}

/** Tarjeta con dos caras que gira sobre el eje vertical. */
export function FlipCard({ flipped, front, back }: { flipped: boolean; front: ComponentChildren; back: ComponentChildren }) {
  return (
    <div class="flip">
      <div class={`flip-card ${flipped ? 'is-flipped' : ''}`}>
        <div class="flip-face flip-front" inert={flipped} aria-hidden={flipped}>
          {front}
        </div>
        <div class="flip-face flip-back" inert={!flipped} aria-hidden={!flipped}>
          {back}
        </div>
      </div>
    </div>
  );
}

export function ViewingBar({ name, what = 'el tablero' }: { name: string; what?: string }) {
  return (
    <div class="viewing-bar">
      <Icon name="flip" size={16} stroke={2.2} />
      <span class="viewing-bar-t">Estás viendo {what} de {name}</span>
      <span class="viewing-bar-s">Girar para volver</span>
    </div>
  );
}

export function Toast() {
  const t = toast.value;
  if (!t) return <div class="toast-slot" aria-live="polite" />;
  return (
    <div class="toast-slot" aria-live="polite">
      <div class="toast" key={t.id}>
        <span class="toast-ic">
          <Icon name="check" size={16} stroke={2.6} />
        </span>
        <p>{t.text}</p>
        {t.action && (
          <button
            type="button"
            onClick={() => {
              t.action!.run();
              toast.value = null;
            }}
          >
            {t.action.label}
          </button>
        )}
      </div>
    </div>
  );
}

export function PixelDialogView() {
  const d = pixelDialog.value;
  if (!d) return null;
  return (
    <div class="pixel-dialog" role="status" key={d.id} onClick={() => (pixelDialog.value = null)}>
      <p class="pixel-dialog-t">
        <span class="pixel-star" aria-hidden="true" />
        {d.title}
      </p>
      <p class="pixel-dialog-x">{d.text}</p>
      <span class="pixel-dialog-caret" aria-hidden="true" />
    </div>
  );
}
