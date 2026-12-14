import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import type { Surprise, Wish } from '../../types';
import { fromInputDate, toInputDate } from '../../logic/format';
import { markWishGiven } from '../../data/wishes';
import { markSurpriseGiven } from '../../data/surprises';
import { markPackGiven } from '../../data/packs';
import { isPack, packSummary } from '../../logic/packs';
import { isHome } from '../../logic/home';
import { plural } from '../../logic/format';
import { meUid, packPieces, partner, profileOf, reportError, showToast } from '../../state/store';
import { Sheet, Thumb } from './common';
import { PackThumb } from './WishItems';
import { Icon } from './Icon';
import { celebrate, flyToHistory } from './effects';
import { occasionName } from './WishItems';
import { themeVars } from './Themed';

export type GiftTarget =
  | { kind: 'wish'; item: Wish; el: HTMLElement | null }
  | { kind: 'surprise'; item: Surprise; el: HTMLElement | null };

export const giftTarget = signal<GiftTarget | null>(null);

export function openGift(t: GiftTarget) {
  giftTarget.value = t;
}

export function GiftSheet() {
  const t = giftTarget.value;
  const [date, setDate] = useState(toInputDate(new Date()));
  const [busy, setBusy] = useState(false);
  const [from, setFrom] = useState('');
  useEffect(() => {
    if (t) {
      setDate(toInputDate(new Date()));
      setFrom('');
    }
  }, [t]);

  const close = () => (giftTarget.value = null);
  const recipientUid = t ? (t.kind === 'wish' ? t.item.owner : t.item.recipient) : '';
  const recipient = recipientUid ? profileOf(recipientUid) : partner.value;
  const isToday = date === toInputDate(new Date());
  const pieces = t?.kind === 'wish' && isPack(t.item) ? packPieces.value.get(t.item.id) ?? [] : null;
  // Casa: no se regala a nadie de los dos, se consigue (os lo regala alguien o lo compráis).
  const home = isHome(recipientUid);

  const confirm = async () => {
    if (!t) return;
    const d = fromInputDate(date) ?? new Date();
    setBusy(true);
    const occ = occasionName(t.item.occasionId);
    const who = home ? from.trim().slice(0, 80) || undefined : undefined;
    const el = t.el;
    close();
    const write =
      t.kind === 'surprise'
        ? markSurpriseGiven(meUid.value, t.item, d, occ)
        : pieces
          ? markPackGiven(meUid.value, t.item, pieces, d, occ, who)
          : markWishGiven(meUid.value, t.item, d, occ, who);
    // No esperamos al servidor: sin conexión la escritura queda encolada.
    write.catch((e) => reportError(e, `No se ha podido marcar como ${home ? 'conseguido' : 'regalado'}`));
    await flyToHistory(el);
    celebrate(recipient.ambiente, 'gift', t.item.name);
    showToast(`${t.item.name} pasa al histórico`);
    setBusy(false);
  };

  return (
    <div style={themeVars(recipient)}>
    <Sheet open={!!t} onClose={close} labelledBy="gift-t">
      {t && (
        <>
          <div class="sheet-head">
            {pieces ? <PackThumb images={packSummary(pieces).images} size={48} /> : <Thumb src={t.item.imageUrl} size={48} />}
            <div class="minw0">
              <h2 id="gift-t" class="sheet-title">{home ? '¿Conseguido?' : '¿Regalado?'}</h2>
              <p class="sheet-sub ellipsis">
                {t.item.name}
                {pieces && ` (${plural(pieces.length, 'pieza', 'piezas')})`} · {home ? 'para casa' : `para ${recipient.name}`}
              </p>
            </div>
          </div>
          {home && (
            <div class="sheet-row">
              <label for="gift-from" class="strong">De parte de</label>
              <input
                id="gift-from"
                type="text"
                class="gift-from"
                maxLength={80}
                autoComplete="off"
                placeholder="Opcional: tía Carmen…"
                value={from}
                onInput={(e) => setFrom((e.target as HTMLInputElement).value)}
              />
            </div>
          )}
          <div class="sheet-row">
            <label for="gift-date" class="grow strong">{home ? 'Fecha' : 'Fecha de entrega'}</label>
            <input
              id="gift-date"
              type="date"
              class="date-input"
              value={date}
              max={toInputDate(new Date(Date.now() + 365 * 86400000))}
              onInput={(e) => setDate((e.target as HTMLInputElement).value)}
            />
          </div>
          <p class="sheet-note">{isToday ? 'Puesta con la de hoy. ' : ''}Pasará al histórico de los dos.</p>
          <div class="sheet-actions">
            <button type="button" class="btn btn--outline" onClick={close}>Cancelar</button>
            <button type="button" class="btn btn--accent btn--wide" onClick={confirm} disabled={busy}>
              <Icon name={home ? 'check' : 'gift'} size={18} stroke={home ? 2.6 : 2} />
              {home ? 'Marcar conseguido' : 'Marcar regalado'}
            </button>
          </div>
        </>
      )}
    </Sheet>
    </div>
  );
}
