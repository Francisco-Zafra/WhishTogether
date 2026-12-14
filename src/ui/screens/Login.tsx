import { useState } from 'preact/hooks';
import { getRedirectResult, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';
import { auth, googleProvider, isConfigured, signInAsTestUser, TEST_USERS, useEmulators } from '../../firebase';
import { authUser, membership, retryMembership } from '../../state/store';
import giftLogo from '../../assets/gift-logo.png';

const standalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

// Completa un posible inicio de sesión por redirección (PWA instalada).
void getRedirectResult(auth).catch((e) => console.warn('Redirección de login', e));

function Brand() {
  return (
    <>
      <img class="login-logo" src={giftLogo} alt="" width={96} height={99} />
      <h1 class="login-title">WishTogether</h1>
    </>
  );
}

export function Login() {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const signIn = async () => {
    setErr('');
    setBusy(true);
    try {
      if (standalone()) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setErr('No se ha podido entrar. Inténtalo de nuevo.');
        console.error(e);
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <div class="login">
      <main class="login-main">
        <Brand />
        <p class="login-sub">
          Lo que queréis, lo que os regaláis
          <br />y alguna sorpresa por el camino.
        </p>
        {!isConfigured && (
          <p class="login-err" role="alert">Falta la configuración de Firebase (variables VITE_FIREBASE_*).</p>
        )}
        {err && <p class="login-err" role="alert">{err}</p>}
        {useEmulators ? (
          <>
            {TEST_USERS.map((u) => (
              <button key={u.uid} type="button" class="login-btn" onClick={() => void signInAsTestUser(u.uid)}>
                Entrar como {u.name}
              </button>
            ))}
            <p class="login-small">
              Modo local de prueba. Abre otra pestaña para entrar con el otro usuario.
            </p>
          </>
        ) : (
          <button type="button" class="login-btn" onClick={signIn} disabled={busy || !isConfigured}>
            <span class="login-g" aria-hidden="true">G</span>
            Entrar con Google
          </button>
        )}
      </main>
    </div>
  );
}

export function NotAllowed() {
  const u = authUser.value;
  return (
    <div class="login">
      <main class="login-main">
        <Brand />
        <p class="login-sub">
          <strong>Esta app es privada.</strong>
          <br />
          Solo pueden entrar las dos personas que la usan.
        </p>
        {u && (
          <p class="login-small">
            Has entrado como {u.email}. Si deberías tener acceso, pide que añadan este identificador a la lista:
            <code class="uid">{u.uid}</code>
          </p>
        )}
        <button type="button" class="login-btn" onClick={() => signOut(auth)}>
          Cerrar sesión
        </button>
      </main>
    </div>
  );
}

export function Offline() {
  return (
    <div class="login">
      <main class="login-main">
        <Brand />
        <p class="login-sub">No hemos podido comprobar tu acceso. Revisa la conexión.</p>
        <button type="button" class="login-btn" onClick={retryMembership}>Reintentar</button>
        <button type="button" class="login-link" onClick={() => signOut(auth)}>Cerrar sesión</button>
      </main>
    </div>
  );
}

export function Splash() {
  return (
    <div class="login splash" aria-busy="true" aria-label="Cargando">
      <img class="login-logo login-logo--pulse" src={giftLogo} alt="" width={96} height={99} />
      {membership.value === 'loading' && <span class="sr-only">Cargando…</span>}
    </div>
  );
}
