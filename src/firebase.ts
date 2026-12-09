import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithCustomToken } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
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

export const isConfigured = Boolean(env.VITE_FIREBASE_API_KEY) || env.VITE_USE_EMULATORS === '1';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = 'es';
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Caché persistente: lectura sin conexión y escrituras encoladas.
export const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (env.VITE_USE_EMULATORS === '1') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  // Solo en desarrollo con emuladores: `?as=<uid>` entra como ese usuario (token sin firmar, que el emulador acepta).
  const as = import.meta.env.DEV && new URLSearchParams(location.search).get('as');
  if (as) {
    const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
    const now = Math.floor(Date.now() / 1000);
    const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
      iss: 'emulator', sub: 'emulator', aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
      iat: now, exp: now + 3600, uid: as,
    })}.`;
    void signInWithCustomToken(auth, token);
  }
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
