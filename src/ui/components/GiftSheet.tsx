import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import type { Surprise, Wish } from '../../types';
import { fromInputDate, toInputDate } from '../../logic/format';
import { markWishGiven } from '../../data/wishes';
import { markSurpriseGiven } from '../../data/surprises';
import { meUid, partner, profileOf, reportError, showToast } from '../../state/store';
import { Sheet, Thumb } from './common';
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
  useEffect(() => {
    if (t) setDate(toInputDate(new Date()));
  }, [t]);

  const close = () => (giftTarget.value = null);
  const recipientUid = t ? (t.kind === 'wish' ? t.item.owner : t.item.recipient) : '';
  const recipient = recipientUid ? profileOf(recipientUid) : partner.value;
  const isToday = date === toInputDate(new Date());

  const confirm = async () => {
    if (!t) return;
    const d = fromInputDate(date) ?? new Date();
    setBusy(true);
    const occ = occasionName(t.item.occasionId);
    const el = t.el;
    close();
    const write =
      t.kind === 'wish'
        ? markWishGiven(meUid.value, t.item, d, occ)
        : markSurpriseGiven(meUid.value, t.item, d, occ);
    // No esperamos al servidor: sin conexión la escritura queda encolada.
    write.catch((e) => reportError(e, 'No se ha podido marcar como regalado'));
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
            <Thumb src={t.item.imageUrl} size={48} />
            <div class="minw0">
              <h2 id="gift-t" class="sheet-title">¿Regalado?</h2>
              <p class="sheet-sub ellipsis">
                {t.item.name} · para {recipient.name}
              </p>
            </div>
          </div>
          <div class="sheet-row">
            <label for="gift-date" class="grow strong">Fecha de entrega</label>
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
              <Icon name="gift" size={18} />
              Marcar regalado
            </button>
          </div>
        </>
      )}
    </Sheet>
    </div>
  );
}
