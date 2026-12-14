// Estado global con signals de Preact + suscripciones en tiempo real (onSnapshot).
import { computed, effect, signal } from '@preact/signals';
import { route, tabOf } from './router';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getDoc, onSnapshot, query, where, type Unsubscribe } from 'firebase/firestore';
import { auth, refs } from '../firebase';
import { emptyFicha, historyFrom, occasionFrom, privateFrom, teaserFrom, userFrom, wishFrom } from '../data/convert';
import { ensureProfile } from '../data/users';
import { ensureYearlyOccasions } from '../data/occasions';
import { piecesByPack } from '../logic/packs';
import { HOME } from '../logic/home';
import type {
  HistoryItem, Idea, Members, Occasion, PrivateItem, Surprise, Teaser, UserProfile, Wish,
} from '../types';

export type Membership = 'loading' | 'signedOut' | 'member' | 'denied' | 'error';

export const authUser = signal<User | null | undefined>(undefined);
export const membership = signal<Membership>('loading');
export const members = signal<Members | null>(null);

export const profiles = signal<Record<string, UserProfile>>({});
export const wishes = signal<Wish[]>([]);
export const occasions = signal<Occasion[]>([]);
export const teasersForMe = signal<Teaser[]>([]);
export const myTeasers = signal<Teaser[]>([]);
export const privateItems = signal<PrivateItem[]>([]);
export const history = signal<HistoryItem[]>([]);
export const dataReady = signal(false);

/** 'me' = mi tablero/ficha; 'partner' = girado */
export const viewing = signal<'me' | 'partner'>('me');

export const meUid = computed(() => authUser.value?.uid ?? '');
export const partnerUid = computed(() => members.value?.uids.find((u) => u !== meUid.value) ?? '');

function placeholderProfile(uid: string, isPartner: boolean): UserProfile {
  const email = isPartner ? members.value?.emails.find((e) => e !== authUser.value?.email) : authUser.value?.email;
  const fromEmail = email?.split('@')[0];
  const myAccent = profiles.value[meUid.value]?.accent?.toLowerCase();
  return {
    uid,
    name: isPartner ? (fromEmail ? fromEmail[0].toUpperCase() + fromEmail.slice(1) : 'Tu pareja') : authUser.value?.displayName?.split(' ')[0] ?? 'Yo',
    avatar: { kind: 'initial' },
    accent: isPartner ? (myAccent === '#6e4a9a' ? '#C24A36' : '#6E4A9A') : '#C24A36',
    ambiente: 'limpio',
    background: 'liso',
    titleFont: 'redondeada',
    defaultView: 'list',
    ficha: emptyFicha(),
    placeholder: true,
  };
}

export const me = computed<UserProfile>(() => profiles.value[meUid.value] ?? placeholderProfile(meUid.value, false));
export const partner = computed<UserProfile>(
  () => profiles.value[partnerUid.value] ?? placeholderProfile(partnerUid.value, true),
);
/** «Perfil» de la lista común: no es de nadie, con un color neutro que no choca con los vuestros. */
export const homeProfile: UserProfile = {
  uid: HOME,
  name: 'Casa',
  avatar: { kind: 'icon', value: 'home' },
  accent: '#5A8A5E',
  ambiente: 'limpio',
  background: 'liso',
  titleFont: 'elegante',
  defaultView: 'list',
  ficha: emptyFicha(),
};
export const profileOf = (uid: string) =>
  uid === HOME ? homeProfile : uid === meUid.value ? me.value : partner.value;

export const surprises = computed(() => privateItems.value.filter((i): i is Surprise => i.kind === 'surprise'));
export const ideas = computed(() =>
  privateItems.value
    .filter((i): i is Idea => i.kind === 'idea')
    .sort((a, b) => (b.createdAt?.getTime() ?? Date.now()) - (a.createdAt?.getTime() ?? Date.now())),
);
export const occasionById = computed(() => new Map(occasions.value.map((o) => [o.id, o])));
/** Piezas de cada pack (por id del pack), ordenadas. */
export const packPieces = computed(() => piecesByPack(wishes.value));

let unsubs: Unsubscribe[] = [];
function stopData() {
  unsubs.forEach((u) => u());
  unsubs = [];
  profiles.value = {};
  wishes.value = [];
  occasions.value = [];
  teasersForMe.value = [];
  myTeasers.value = [];
  privateItems.value = [];
  history.value = [];
  dataReady.value = false;
}

const onErr = (what: string) => (e: unknown) => console.error(`Error escuchando ${what}`, e);

function startData(uid: string) {
  stopData();
  let pending = 3;
  const ready = () => {
    if (--pending <= 0) dataReady.value = true;
  };
  unsubs.push(
    onSnapshot(refs.users(), (s) => {
      const next: Record<string, UserProfile> = {};
      s.forEach((d) => (next[d.id] = userFrom(d.id, d.data())));
      profiles.value = next;
      ready();
    }, onErr('perfiles')),
    onSnapshot(refs.wishes(), (s) => {
      wishes.value = s.docs.map((d) => wishFrom(d.id, d.data()));
      ready();
    }, onErr('deseos')),
    onSnapshot(refs.occasions(), (s) => {
      occasions.value = s.docs.map((d) => occasionFrom(d.id, d.data()));
      ready();
      if (!s.metadata.fromCache) void ensureYearlyOccasions(uid, occasions.value);
    }, onErr('ocasiones')),
    // Las reglas exigen que la consulta filtre por destinatario o por autor.
    onSnapshot(query(refs.teasers(), where('recipient', '==', uid)), (s) => {
      teasersForMe.value = s.docs.map((d) => teaserFrom(d.id, d.data()));
    }, onErr('sorpresas para mí')),
    onSnapshot(query(refs.teasers(), where('createdBy', '==', uid)), (s) => {
      myTeasers.value = s.docs.map((d) => teaserFrom(d.id, d.data()));
    }, onErr('mis teasers')),
    onSnapshot(refs.privateItems(uid), (s) => {
      privateItems.value = s.docs.map((d) => privateFrom(d.id, d.data()));
    }, onErr('privado')),
    onSnapshot(refs.history(), (s) => {
      history.value = s.docs.map((d) => historyFrom(d.id, d.data()));
    }, onErr('histórico')),
  );
}

async function checkMembership(user: User) {
  membership.value = 'loading';
  try {
    const snap = await getDoc(refs.members());
    const data = snap.data() as Members | undefined;
    if (!data || !Array.isArray(data.uids) || !data.uids.includes(user.uid)) {
      members.value = null;
      membership.value = 'denied';
      return;
    }
    members.value = { uids: data.uids, emails: data.emails ?? [] };
    membership.value = 'member';
    startData(user.uid);
    const other = data.uids.find((u) => u !== user.uid);
    let partnerAccent: string | undefined;
    if (other) {
      const p = await getDoc(refs.user(other)).catch(() => null);
      partnerAccent = p?.data()?.accent;
    }
    await ensureProfile(user.uid, user.displayName, partnerAccent);
  } catch (e) {
    console.error(e);
    // Sin conexión y sin caché: no podemos saber si es miembro.
    membership.value = 'error';
  }
}

export function initSession() {
  onAuthStateChanged(auth, (user) => {
    authUser.value = user;
    viewing.value = 'me';
    if (!user) {
      stopData();
      members.value = null;
      membership.value = 'signedOut';
      return;
    }
    void checkMembership(user);
  });
}

export function retryMembership() {
  if (authUser.value) void checkMembership(authUser.value);
}

// ---------- avisos (toasts) ----------
export interface ToastMsg {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}
export const toast = signal<ToastMsg | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function showToast(text: string, action?: ToastMsg['action']) {
  clearTimeout(toastTimer);
  toast.value = { id: Date.now(), text, action };
  toastTimer = setTimeout(() => (toast.value = null), action ? 5000 : 3000);
}

export function reportError(e: unknown, fallback = 'No se ha podido guardar') {
  console.error(e);
  const code = (e as { code?: string })?.code;
  showToast(code === 'permission-denied' ? 'No tienes permiso para hacer eso' : fallback);
}

/** Perfil cuyos colores se ven ahora: el del otro en Tablero/Ficha girados; si no, el mío. */
export const shownProfile = computed<UserProfile>(() => {
  const tab = tabOf(route.value);
  if (tab === 'casa') return homeProfile;
  const flipTab = !['historico', 'ajustes', 'nuevo', 'editar'].includes(tab);
  return flipTab && viewing.value === 'partner' ? partner.value : me.value;
});

// theme-color (barras del sistema arriba y abajo) = acento de quien se está viendo
effect(() => {
  const accent = shownProfile.value.accent;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', accent);
});
