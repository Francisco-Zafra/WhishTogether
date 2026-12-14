import { initializeApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  GoogleAuthProvider,
  signInWithCustomToken,
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  connectFirestoreEmulator,
  collection,
  doc,
} from 'firebase/firestore';

const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'demo-wishtogether',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const useEmulators = env.VITE_USE_EMULATORS === '1';
export const isConfigured = Boolean(env.VITE_FIREBASE_API_KEY) || useEmulators;

export const app = initializeApp(firebaseConfig);
// Con emuladores, la sesión y la caché son de cada pestaña: así una pestaña puede ser
// un usuario y otra pestaña el otro, en el mismo navegador.
export const auth = useEmulators
  ? initializeAuth(app, { persistence: browserSessionPersistence, popupRedirectResolver: browserPopupRedirectResolver })
  : getAuth(app);
auth.languageCode = 'es';
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Caché persistente: lectura sin conexión y escrituras encoladas.
export const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: useEmulators
    ? memoryLocalCache()
    : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

/** Usuarios de prueba que siembra scripts/seed-local.mjs (solo con emuladores). */
export const TEST_USERS = [
  { uid: 'ana', name: 'Ana' },
  { uid: 'luis', name: 'Luis' },
];

/** Solo con emuladores: entra como `uid` con un token sin firmar, que el emulador acepta. */
export function signInAsTestUser(uid: string) {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  const now = Math.floor(Date.now() / 1000);
  const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
    iss: 'emulator', sub: 'emulator', aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: now, exp: now + 3600, uid,
  })}.`;
  return signInWithCustomToken(auth, token);
}

if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  // `?as=<uid>` entra directamente como ese usuario.
  const as = import.meta.env.DEV && new URLSearchParams(location.search).get('as');
  if (as) void signInAsTestUser(as);
}

export const refs = {
  members: () => doc(db, 'config', 'members'),
  user: (uid: string) => doc(db, 'users', uid),
  users: () => collection(db, 'users'),
  wishes: () => collection(db, 'wishes'),
  wish: (id: string) => doc(db, 'wishes', id),
  occasions: () => collection(db, 'occasions'),
  occasion: (id: string) => doc(db, 'occasions', id),
  teasers: () => collection(db, 'teasers'),
  teaser: (id: string) => doc(db, 'teasers', id),
  privateItems: (uid: string) => collection(db, 'private', uid, 'items'),
  privateItem: (uid: string, id: string) => doc(db, 'private', uid, 'items', id),
  history: () => collection(db, 'history'),
  historyItem: (id: string) => doc(db, 'history', id),
};
