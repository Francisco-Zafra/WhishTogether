# WishTogether

PWA de lista de deseos para una pareja (exactamente dos usuarios). Preact + Vite + TypeScript, Firebase Auth (Google) y Firestore, sin backend propio. Se publica en GitHub Pages.

## Desarrollo

```bash
npm install
cp .env.example .env      # rellena la configuración web de Firebase
npm run dev
```

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Typecheck + build de producción en `dist/` (incluye el service worker) |
| `npm test` | Tests unitarios de la lógica (duplicados, orden, ocasiones, share, colores, formato) |
| `npm run test:rules` | Tests de las reglas de Firestore en el emulador (requiere Java 11+) |
| `npm run icons` | Regenera los iconos de `public/icons/` desde `resources/icon.png` (Python con Pillow y NumPy) |

> En Windows, lanza vitest desde una ruta con la letra de unidad en mayúscula (`C:\...`); con `/c/...` en Git Bash vitest se carga dos veces y falla con «failed to find the current suite».

Para trabajar contra los emuladores en local: `VITE_USE_EMULATORS=1` en `.env` y `npx firebase emulators:start --only auth,firestore --project demo-wishtogether`.

## Puesta en marcha de Firebase

1. Crea un proyecto en la consola de Firebase y añade una **app web**. Copia su configuración a `.env` (y a los secretos de GitHub, ver abajo).
2. **Authentication → Sign-in method**: activa Google.
3. **Authentication → Settings → Authorized domains**: añade `<tu-usuario>.github.io`.
4. **Firestore**: crea la base de datos (modo producción).
5. Despliega las reglas:
   ```bash
   npx firebase login
   npx firebase deploy --only firestore:rules --project <id-del-proyecto>
   ```
6. **Alta de la pareja.** Cada uno entra una vez en la app: verá la pantalla «Esta app es privada» con su UID. Después, en la consola de Firestore, crea a mano el documento `config/members`:
   ```
   uids:   ["<uid-de-uno>", "<uid-del-otro>"]   (array de strings)
   emails: ["<email-de-uno>", "<email-del-otro>"] (opcional, solo para mostrar)
   ```
   Las reglas impiden escribir este documento desde la app, así que nadie más puede colarse.

## Imágenes

El almacén se elige con `VITE_IMAGE_STORE`:

- **`inline`** (por defecto): la foto se redimensiona en el móvil (WebP, ≤150 KB) y se guarda como data URL dentro del propio documento. No necesita Firebase Storage ni el plan Blaze.
- **`storage`**: sube la imagen a Firebase Storage (despliega también `storage.rules`). Los proyectos nuevos pueden necesitar el plan Blaze para usar Storage.

Las URLs de imagen pegadas (http/https) se guardan tal cual en ambos modos.

## Despliegue en GitHub Pages

El workflow `.github/workflows/deploy.yml` se lanza con cada push a `main`: tests unitarios, tests de reglas, build con `BASE_PATH=/<repo>/` y publicación.

1. **Settings → Pages → Source**: «GitHub Actions».
2. **Settings → Secrets and variables → Actions**, añade como secretos: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`.
3. Opcional: variable `VITE_IMAGE_STORE=storage`.

La configuración web de Firebase no es secreta (acaba en el bundle); lo que protege los datos son las reglas y la lista de miembros.

## Privacidad de las sorpresas

- El contenido de sorpresas e ideas vive en `private/{uid}/items`, que solo puede leer su dueño.
- El destinatario solo ve `teasers/{id}`, que las reglas limitan a `recipient`, `createdBy`, `occasionId`, `expectedDate` y `createdAt`.
- Al marcar como regalado, el histórico (compartido) se crea en el mismo batch que borra la sorpresa y su teaser.

Los tests de `tests/firestore.rules.test.ts` cubren estos casos, además de usuarios no autorizados, el borrado de un deseo ajeno al regalarlo y que el histórico solo admita cambiar la fecha de entrega.

## Compartir desde otras apps

Instalada como PWA en Android, aparece en el menú «Compartir». El service worker recibe el POST en `share-target`, guarda título, texto, URL e imagen en la caché y abre el formulario prerrellenado (`#/nuevo?shared=1`).
