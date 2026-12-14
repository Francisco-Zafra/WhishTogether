import { useState } from 'preact/hooks';
import { cleanRoom, MAX_ROOM, roomIcon, roomKey, roomVars } from '../../logic/home';
import { Icon } from './Icon';

/** Etiqueta de habitación (en filas, fichas y filtros). */
export function RoomTag({ room }: { room: string }) {
  return (
    <span class="room-tag" style={roomVars(room)}>
      <Icon name={roomIcon(room)} size={12} stroke={2.2} />
      {room}
    </span>
  );
}

/** Elegir habitación: una de la lista o una nueva. Tocar la elegida la quita. */
export function RoomPicker({ value, options, onChange, labelledBy }: {
  value: string;
  options: string[];
  onChange: (room: string) => void;
  labelledBy?: string;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const all = value && !options.some((o) => roomKey(o) === roomKey(value)) ? [...options, value] : options;
  const add = () => {
    const r = cleanRoom(draft, options);
    if (r) onChange(r);
    setDraft('');
    setAdding(false);
  };
  return (
    <div class="room-pick" role="group" aria-labelledby={labelledBy}>
      {all.map((r) => {
        const on = !!value && roomKey(r) === roomKey(value);
        return (
          <button type="button" key={r} class="chip room-chip" style={roomVars(r)} aria-pressed={on} onClick={() => onChange(on ? '' : r)}>
            <Icon name={roomIcon(r)} size={14} stroke={2.2} />
            {r}
          </button>
        );
      })}
      {adding ? (
        <span class="room-new">
          <input
            type="text"
            aria-label="Nueva habitación"
            placeholder="Despacho…"
            maxLength={MAX_ROOM}
            value={draft}
            ref={(el) => el?.focus()}
            onInput={(e) => setDraft((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              } else if (e.key === 'Escape') setAdding(false);
            }}
            onBlur={add}
          />
        </span>
      ) : (
        <button type="button" class="chip room-chip room-chip--add" onClick={() => setAdding(true)}>
          <Icon name="plus" size={14} stroke={2.4} />
          Otra
        </button>
      )}
    </div>
  );
}

/** Casita ilustrada al final de la lista de casa. */
export function CozyHouse() {
  const ink = '#4A3A36';
  return (
    <figure class="cozy-house" aria-hidden="true">
      <svg viewBox="0 0 220 132" width="200" height="120">
        {/* humo */}
        <path d="M150 20c-4-4 2-8-2-12M158 18c-4-5 3-8-1-13" stroke="#CFC6BC" stroke-width="2.2" fill="none" stroke-linecap="round" />
        {/* chimenea */}
        <rect x="143" y="26" width="13" height="22" rx="2" fill="#C9634A" stroke={ink} stroke-width="2.2" />
        {/* fachada */}
        <rect x="58" y="56" width="104" height="62" rx="6" fill="#FFF3DF" stroke={ink} stroke-width="2.4" />
        {/* tejado */}
        <path d="M46 60L110 18l64 42" fill="#E58B6D" stroke={ink} stroke-width="2.4" stroke-linejoin="round" />
        <path d="M46 60h128" stroke={ink} stroke-width="2.4" stroke-linecap="round" />
        {/* ventanita del tejado con corazón */}
        <circle cx="110" cy="42" r="8" fill="#FFE08A" stroke={ink} stroke-width="2" />
        <path d="M110 46s-4-2.4-4-5a2 2 0 0 1 4-1 2 2 0 0 1 4 1c0 2.6-4 5-4 5z" fill="#E58B6D" />
        {/* ventanas encendidas */}
        <rect x="70" y="70" width="22" height="20" rx="3" fill="#FFE08A" stroke={ink} stroke-width="2.2" />
        <path d="M81 70v20M70 80h22" stroke={ink} stroke-width="1.8" />
        <rect x="128" y="70" width="22" height="20" rx="3" fill="#FFE08A" stroke={ink} stroke-width="2.2" />
        <path d="M139 70v20M128 80h22" stroke={ink} stroke-width="1.8" />
        {/* jardineras */}
        <rect x="68" y="90" width="26" height="6" rx="2" fill="#C9634A" stroke={ink} stroke-width="1.8" />
        <rect x="126" y="90" width="26" height="6" rx="2" fill="#C9634A" stroke={ink} stroke-width="1.8" />
        <circle cx="74" cy="89" r="2.6" fill="#F28FA6" /><circle cx="81" cy="88" r="2.6" fill="#FFD166" /><circle cx="88" cy="89" r="2.6" fill="#F28FA6" />
        <circle cx="132" cy="89" r="2.6" fill="#FFD166" /><circle cx="139" cy="88" r="2.6" fill="#F28FA6" /><circle cx="146" cy="89" r="2.6" fill="#FFD166" />
        {/* puerta */}
        <path d="M100 118V96a10 10 0 0 1 20 0v22" fill="#5A8A5E" stroke={ink} stroke-width="2.4" />
        <circle cx="115" cy="108" r="1.6" fill="#FFE08A" />
        {/* plantas */}
        <path d="M34 118c-2-14 4-22 10-26-1 9 1 17-4 26M44 118c2-12 9-17 16-18-4 7-6 13-11 18" fill="#7FB07A" stroke={ink} stroke-width="1.8" stroke-linejoin="round" />
        <path d="M176 118c-3-9 2-16 9-18 0 8-2 13-6 18M184 118c1-10 8-14 14-14-3 6-5 10-9 14" fill="#7FB07A" stroke={ink} stroke-width="1.8" stroke-linejoin="round" />
        {/* suelo */}
        <path d="M18 119h184" stroke={ink} stroke-width="2.4" stroke-linecap="round" />
        <path d="M100 122h20" stroke="#C9B9A6" stroke-width="3" stroke-linecap="round" />
      </svg>
      <figcaption>Hogar, dulce hogar</figcaption>
    </figure>
  );
}
