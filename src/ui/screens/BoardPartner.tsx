import { useRef, useState } from 'preact/hooks';
import type { Surprise, ViewMode, Wish } from '../../types';
import { formatDayMonth, formatPrice, hostOf, ensureProtocol } from '../../logic/format';
import { duplicateMessage, findDuplicate } from '../../logic/duplicates';
import { topLevel } from '../../logic/packs';
import { addIdea, deleteIdea } from '../../data/surprises';
import { deleteWish } from '../../data/wishes';
import { ideas, meUid, partner, partnerUid, reportError, showToast, surprises, wishes } from '../../state/store';
import { navigate } from '../../state/router';
import { Empty, IconButton, OnlyYou, SectionHeader, Thumb, ViewToggle } from '../components/common';
import { Icon } from '../components/Icon';
import { WishCollection, occasionName } from '../components/WishItems';
import { openGift } from '../components/GiftSheet';
import { openWish } from '../components/WishSheet';
import { dupSourcesFor } from '../components/dups';
import { slideOut } from '../components/effects';
import { BoardHeader } from './BoardMine';
import { PasteleriaAwning, PasteleriaShelf } from '../ambientes/Decor';
import { ViewingBar } from '../components/Shell';

function SurpriseRow({ s }: { s: Surprise }) {
  const rowRef = useRef<HTMLLIElement>(null);
  const dup = findDuplicate({ name: s.name, url: s.url }, dupSourcesFor(s.recipient, s.id));
  const date = s.expectedDate ? formatDayMonth(s.expectedDate) : undefined;
  const meta = [formatPrice(s.price), occasionName(s.occasionId), date].filter(Boolean).join(' · ');
  return (
    <li class="row row--top" ref={rowRef}>
      <Thumb src={s.imageUrl} size={56} />
      <div class="row-text">
        <button type="button" class="row-link" onClick={() => navigate(`/editar/sorpresa/${s.id}`, { transition: true })}>
          <span class="row-name">{s.name}</span>
          {meta && <span class="row-meta">{meta}</span>}
        </button>
        {s.url && (
          <a class="ext-link" href={ensureProtocol(s.url)} target="_blank" rel="noopener noreferrer">
            <Icon name="link" size={14} />
            {hostOf(s.url)}
          </a>
        )}
        {dup && (
          <p class={`dup dup--${dup.level}`}>
            <Icon name={dup.level === 'same' ? 'alert' : 'clock'} size={14} />
            <span>{duplicateMessage(dup, partner.value.name)}</span>
          </p>
        )}
        <button type="button" class="btn btn--accent btn--sm" onClick={() => openGift({ kind: 'surprise', item: s, el: rowRef.current })}>
          <Icon name="gift" size={16} />
          Regalado
        </button>
      </div>
    </li>
  );
}

function IdeasSection() {
  const [text, setText] = useState('');
  const p = partner.value;
  const list = ideas.value.filter((i) => i.recipient === p.uid);
  const submit = (e: Event) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText('');
    addIdea(meUid.value, p.uid, t).catch((err) => reportError(err));
  };
  return (
    <section class="section section--band">
      <SectionHeader title={`Tus ideas sobre ${p.name}`} right={<OnlyYou />} />
      <form class="quick-idea" onSubmit={submit}>
        <Icon name="plus" size={18} />
        <label class="sr-only" for="idea-input">Nueva idea privada</label>
        <input
          id="idea-input"
          type="text"
          placeholder="Apunta una idea rápida…"
          value={text}
          maxLength={500}
          enterKeyHint="done"
          onInput={(e) => setText((e.target as HTMLInputElement).value)}
        />
      </form>
      {list.length > 0 && (
        <ul class="rows">
          {list.map((i) => (
            <li class="row" key={i.id}>
              <span class="idea-ic"><Icon name="idea" size={18} /></span>
              <p class="idea-t">{i.text}</p>
              <button
                type="button"
                class="pill-btn"
                onClick={() => navigate(`/nuevo?para=partner&tipo=sorpresa&idea=${i.id}`, { transition: true })}
              >
                <Icon name="gift" size={14} />A sorpresa
              </button>
              <IconButton
                icon="x"
                label="Borrar idea"
                size={36}
                iconSize={16}
                onClick={() => deleteIdea(meUid.value, i.id).catch((e) => reportError(e))}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function BoardPartner() {
  const p = partner.value;
  const uid = partnerUid.value;
  const amb = p.ambiente;
  const [view, setView] = useState<ViewMode>(p.defaultView);
  const sugRefs = useRef<Record<string, HTMLLIElement | null>>({});

  const theirs = topLevel(wishes.value.filter((w) => w.owner === uid && w.status === 'active')).sort((a, b) => a.order - b.order);
  const mySuggestions = wishes.value.filter((w) => w.owner === uid && w.status === 'pending' && w.createdBy === meUid.value);
  const mySurprises = surprises.value
    .filter((s) => s.recipient === uid)
    .sort((a, b) => (a.expectedDate?.getTime() ?? 0) - (b.expectedDate?.getTime() ?? 0));

  const removeSuggestion = async (w: Wish) => {
    if (!confirm(`¿Borrar la sugerencia «${w.name}»?`)) return;
    await slideOut(sugRefs.current[w.id]);
    deleteWish(w.id).catch((e) => reportError(e));
    showToast('Sugerencia borrada');
  };

  if (!uid) {
    return (
      <div class="board">
        <ViewingBar name={p.name} />
        <Empty icon="heart" title="Aún no hay pareja" text="Añade su uid a config/members para ver su tablero." />
      </div>
    );
  }

  return (
    <div class="board">
      <ViewingBar name={p.name} />
      {amb === 'pasteleria' && <PasteleriaAwning />}
      <BoardHeader profile={p} title={`Deseos de ${p.name}`} subtitle="Ordenados por su prioridad" addFor="partner" />
      <main class="board-main">
        <section class="section list-section">
          <div class="listbar">
            <p class="hint hint--inline">
              <Icon name="gift" size={14} />
              Toca el regalo para marcarlo como regalado
            </p>
            <ViewToggle value={view} onChange={setView} />
          </div>
          {theirs.length === 0 ? (
            <Empty title={`${p.name} aún no ha añadido deseos`} text="Puedes sugerirle algo con el botón +." />
          ) : (
            <div class="vitrina">
              <WishCollection
                items={theirs}
                view={view}
                ambiente={amb}
                onOpen={openWish}
                onGift={(w, el) => openGift({ kind: 'wish', item: w, el })}
              />
            </div>
          )}
        </section>

        {mySuggestions.length > 0 && (
          <section class="section section--band">
            <SectionHeader title={`Tus sugerencias · ${mySuggestions.length}`} />
            <ul class="rows">
              {mySuggestions.map((w) => (
                <li class="row" key={w.id} ref={(el) => {
                  sugRefs.current[w.id] = el;
                }}>
                  <Thumb src={w.imageUrl} size={48} />
                  <div class="row-text">
                    <p class="row-name">{w.name}</p>
                    <p class="row-meta">
                      <span class="pending">Pendiente</span>
                      {[formatPrice(w.price), occasionName(w.occasionId)].filter(Boolean).map((t) => ` · ${t}`).join('')}
                    </p>
                  </div>
                  <IconButton icon="edit" label={`Editar ${w.name}`} onClick={() => navigate(`/editar/deseo/${w.id}`, { transition: true })} />
                  <IconButton icon="trash" label={`Borrar ${w.name}`} onClick={() => removeSuggestion(w)} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section class="section section--band">
          <SectionHeader title={`Tus sorpresas para ${p.name}${mySurprises.length ? ` · ${mySurprises.length}` : ''}`} right={<OnlyYou />} />
          {mySurprises.length === 0 ? (
            <p class="section-empty">
              {p.name} solo verá «Sorpresa», la ocasión y la fecha prevista. Prepárala con el botón +.
            </p>
          ) : (
            <ul class="rows">
              {mySurprises.map((s) => (
                <SurpriseRow s={s} key={s.id} />
              ))}
            </ul>
          )}
        </section>

        <IdeasSection />
      </main>
      {amb === 'pasteleria' && <PasteleriaShelf />}
    </div>
  );
}
