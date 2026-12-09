import { getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { refs } from '../firebase';
import { PALETTE } from '../logic/color';
import type { Ficha, UserProfile } from '../types';
import { emptyFicha } from './convert';

/** Crea el perfil la primera vez que entra alguien, con un color distinto al del otro. */
export async function ensureProfile(uid: string, displayName: string | null, partnerAccent?: string): Promise<void> {
  const ref = refs.user(uid);
  const snap = await getDoc(ref).catch(() => null);
  if (snap?.exists()) return;
  const accent =
    PALETTE.find((p) => p.hex.toLowerCase() !== (partnerAccent ?? '').toLowerCase())?.hex ?? PALETTE[0].hex;
  await setDoc(ref, {
    name: (displayName ?? 'Yo').split(' ')[0].slice(0, 40) || 'Yo',
    avatar: { kind: 'initial' },
    accent,
    ambiente: 'limpio',
    background: 'liso',
    titleFont: 'redondeada',
    defaultView: 'list',
    ficha: emptyFicha(),
    updatedAt: serverTimestamp(),
  });
}

type ProfilePatch = Partial<Omit<UserProfile, 'uid' | 'ficha' | 'placeholder'>>;

export async function updateProfile(uid: string, patch: ProfilePatch): Promise<void> {
  const data: Record<string, unknown> = { ...patch, updatedAt: serverTimestamp() };
  // Firestore no admite undefined: los opcionales vacíos se guardan como cadena vacía.
  if ('quote' in patch) data.quote = patch.quote ?? '';
  if ('backgroundImage' in patch) data.backgroundImage = patch.backgroundImage ?? '';
  await updateDoc(refs.user(uid), data);
}

export async function updateFicha(uid: string, ficha: Ficha): Promise<void> {
  const { updatedAt: _ignored, ...rest } = ficha;
  await updateDoc(refs.user(uid), { ficha: { ...rest, updatedAt: serverTimestamp() }, updatedAt: serverTimestamp() });
}
