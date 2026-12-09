# WishTogether — Especificación técnica para implementación

> Documento para Claude Code. Describe qué construir, con qué stack, el modelo de datos, las reglas de seguridad y el comportamiento de cada pantalla.
> Diseño de referencia (canvas con todas las pantallas): https://claude.ai/code/artifact/e266bf5d-8f0d-461d-930a-bb2ef793bed3

---

## 1. Resumen

App de wishlist de regalos para **una pareja (exactamente dos usuarios)**. Cada persona tiene su tablero de deseos y puede "girar" para ver el del otro. Incluye sugerencias, sorpresas secretas, ideas privadas, ficha de tallas y gustos, ocasiones con fecha e histórico compartido.

- PWA instalable en Android. **Solo móvil** (en escritorio, centrar una columna de máx. 480 px).
- **Solo modo claro.** Idioma: **español** (todas las cadenas en español, fechas con `Intl` `es-ES`).
- Login con **Google**.
- Hosting estático en **GitHub Pages** + **Firebase** (Auth + Firestore). **Sin backend propio** (sin Cloud Functions, sin Cloudflare, sin servidores).

## 2. Stack

| Pieza | Elección |
|---|---|
| Build | Vite + TypeScript |
| UI | Preact (o React; mismo código con `preact/compat`) |
| Router | Hash router (`#/tablero`, `#/ficha`…) para que funcione en GitHub Pages sin 404 |
| Estado | Signals de Preact o Zustand; suscripciones en tiempo real con `onSnapshot` |
| PWA | `vite-plugin-pwa` (Workbox), manifest con `share_target` |
| Firebase | SDK modular v10+: `firebase/auth`, `firebase/firestore` (con caché persistente offline) |
| Drag & drop | `@dnd-kit/sortable` o SortableJS (soporte táctil obligatorio) |
| Estilos | CSS Modules o CSS plano con variables (`--accent`, etc.). Sin frameworks de componentes pesados |
| Tests | Vitest para lógica; `@firebase/rules-unit-testing` + emulador para reglas |
| Deploy | GitHub Actions → GitHub Pages (`base` de Vite = `/<repo>/`) |

Configuración de Firebase en `src/firebase.ts` desde variables `VITE_FIREBASE_*` (no son secretas, pero sí van en `.env` y en los secrets del workflow).

### Imágenes
Decisión a confirmar con el usuario, implementar detrás de una interfaz `ImageStore` para poder cambiar:
1. **Recomendado:** redimensionar en cliente (máx. 800 px de lado, WebP calidad ~0.8) y subir a **Firebase Storage**. *Nota:* en proyectos nuevos Storage puede requerir el plan Blaze (tiene cuota gratuita); verificarlo antes.
2. **Alternativa sin Storage:** guardar URL externa de la imagen (si se pega una URL) o una miniatura muy comprimida (≤ 150 KB, base64) dentro del documento de Firestore (límite 1 MiB por documento).

## 3. Usuarios y pareja

- Solo dos cuentas pueden entrar. Lista blanca en `config/members` (doc con `uids: [uidA, uidB]` y `emails: [...]`), creada a mano en la consola la primera vez.
- Si alguien no autorizado inicia sesión: pantalla "Esta app es privada" + cerrar sesión.
- "El otro" = el uid de `members` que no es el mío.

## 4. Modelo de datos (Firestore)

> Principio clave: **lo que el destinatario no debe ver no puede estar en documentos que él pueda leer.** La privacidad se garantiza con reglas y estructura, no ocultando en la UI.

```
config/members                      { uids: [a, b], emails: [..] }

users/{uid}                         perfil + personalización + ficha (legible por ambos, editable solo por su dueño)
  name, avatar: { kind: 'initial'|'photo'|'icon', value }, quote?
  accent: '#C24A36'                 color de acento (no puede coincidir con el del otro)
  ambiente: 'limpio'|'album'|'fiesta'|'pasteleria'|'acuarela'|'pixel'
  background: 'liso'|'puntos'|'rayas'|'imagen', backgroundImage?
  titleFont: 'redondeada'|'elegante'|'mano'
  defaultView: 'list'|'grid'
  ficha: {
    sizes: { ropa, calzado, anillo },
    colors: [{ name, hex }], brands: [string], dontWant: [string], alreadyHave: [string],
    updatedAt
  }

wishes/{id}                         deseos y sugerencias (visibles para ambos)
  owner: uid                        dueño de la lista
  createdBy: uid                    si != owner → vino de una sugerencia
  status: 'active'|'pending'        pending = sugerencia sin aceptar
  name, url?, imageUrl?, price?: number (céntimos, opcional), currency: 'EUR'
  occasionId?, notes?
  order: number                     orden manual = prioridad (fractional indexing)
  createdAt, updatedAt

occasions/{id}                      compartidas
  name, date (Timestamp, día), yearly: boolean, createdBy, createdAt

teasers/{id}                        lo ÚNICO que el destinatario ve de una sorpresa
  recipient: uid, createdBy: uid, occasionId?, expectedDate, createdAt

private/{uid}/items/{id}            solo lo lee/escribe {uid}
  kind: 'surprise'|'idea'
  recipient: uid
  -- surprise: name, url?, imageUrl?, price?, occasionId?, notes?, teaserId
  -- idea: text, createdAt

history/{id}                        compartido, aparece al marcar "Regalado"
  recipient, giver, name, url?, imageUrl?, price?, occasionId?, occasionName (copia)
  deliveredAt (editable), wasSurprise: boolean, createdAt
```

### Flujos de escritura (usar `writeBatch` / transacciones)
- **Crear sorpresa:** batch → `private/{me}/items/{id}` + `teasers/{tid}` (solo recipient, occasionId, expectedDate).
- **Convertir idea en sorpresa:** abre el formulario precargado; al guardar, crear sorpresa y borrar la idea.
- **Regalado (deseo):** batch → crear `history/{id}` con el contenido + borrar `wishes/{id}`.
- **Regalado (sorpresa):** batch → crear `history/{id}` con contenido completo y `wasSurprise: true` + borrar `private/{me}/items/{id}` + borrar `teasers/{tid}`.
- **Aceptar sugerencia:** `status: 'pending' → 'active'` y `order` al final de la lista. **Descartar:** borrar.
- **Reordenar:** actualizar solo `order` del elemento movido (valor entre vecinos).

## 5. Reglas de seguridad (borrador; cubrir con tests)

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function signedIn() { return request.auth != null; }
    function members() { return get(/databases/$(db)/documents/config/members).data.uids; }
    function isMember() { return signedIn() && request.auth.uid in members(); }
    function me() { return request.auth.uid; }

    match /config/members { allow read: if signedIn(); allow write: if false; }

    match /users/{uid} {
      allow read: if isMember();
      allow write: if isMember() && uid == me();
    }

    match /wishes/{id} {
      allow read: if isMember();
      // crear: en mi lista (active) o en la del otro como sugerencia (pending)
      allow create: if isMember() && request.resource.data.createdBy == me()
        && (request.resource.data.owner == me() && request.resource.data.status == 'active'
            || request.resource.data.owner != me() && request.resource.data.status == 'pending');
      // dueño: todo sobre sus deseos (aceptar = pasar a active, reordenar, editar, borrar)
      // autor de una sugerencia pendiente: editar/borrar mientras siga pending
      allow update: if isMember() && (resource.data.owner == me()
        || (resource.data.createdBy == me() && resource.data.status == 'pending'
            && request.resource.data.status == 'pending'));
      allow delete: if isMember() && (resource.data.owner == me()
        || (resource.data.createdBy == me() && resource.data.status == 'pending'));
      // El no-dueño necesita borrar al marcar "Regalado": permitirlo solo si existe
      // en el mismo batch el doc de history (usar getAfter en la regla).
    }

    match /teasers/{id} {
      allow read: if isMember() && (resource.data.recipient == me() || resource.data.createdBy == me());
      allow create, delete: if isMember() && request.resource.data.createdBy == me()
        || resource.data.createdBy == me();
      allow update: if isMember() && resource.data.createdBy == me();
    }

    match /private/{uid}/items/{id} {
      allow read, write: if isMember() && uid == me();
    }

    match /occasions/{id} { allow read, write: if isMember(); }

    match /history/{id} {
      allow read, create: if isMember();
      allow update: if isMember();          // solo deliveredAt; validar campos con diff().affectedKeys()
      allow delete: if false;
    }
  }
}
```

Tests obligatorios de reglas: el destinatario **no** puede leer `private/{otro}/…`; un teaser no contiene campos de contenido (validar con `keys().hasOnly([...])`); un usuario no autorizado no lee nada.

## 6. Reglas de privacidad en la UI

- El contenido de una sorpresa **nunca** aparece para quien la recibe: ni en contadores de deseos, ni en sumas de precio, ni en avisos, ni en notificaciones. Solo se muestra el teaser: "Sorpresa · [ocasión] · [fecha prevista]".
- Ideas privadas y avisos de duplicado: solo los ve quien los crea.
- No mostrar totales de precio en ningún sitio (evita filtraciones indirectas).

## 7. Navegación

Barra inferior fija (68 px): **Tablero · Ficha · [Girar] · Histórico · Ajustes**.
- **Girar** (botón central oscuro, con un mini avatar del otro arriba a la derecha) alterna la vista "mía" ↔ "del otro". Afecta a Tablero y Ficha. Histórico y Ajustes no cambian.
- Estado global `viewing: 'me' | 'partner'`. Al girar, el tablero/ficha del otro se pinta con **su** personalización (acento, ambiente, fondo, letra, avatar).
- Al ver lo del otro: barra superior de 40 px con su acento: "Estás viendo el tablero de [nombre] · Girar para volver".

## 8. Pantallas

### 8.1 Login
Fondo cálido, dos círculos solapados (acentos de ambos), título "WishTogether" (Fraunces itálica 46 px), subtítulo, botón oscuro "Entrar con Google" (`signInWithPopup`, fallback `signInWithRedirect` en PWA instalada).

### 8.2 Tablero (mío)
De arriba abajo:
1. **Cabecera:** avatar 36 px, título "Mis deseos", subtítulo con la próxima ocasión: "Faltan **N días** para [ocasión] · [fecha]". Botón "+" (44 px, acento) → formulario.
2. **Franja de sorpresas** (si hay teasers para mí): iconos apilados + "Sorpresa · [ocasión más próxima]" / "Prevista el [fecha] · y N más" + contador. No se puede editar, borrar ni ocultar.
3. **Sugerencias de [otro] · N:** filas con miniatura 48, nombre, "precio · ocasión", botones ✕ (descartar) y ✓ (aceptar).
4. **Barra de lista:** "Mi orden ▾" (opciones: Mi orden, Más recientes, Precio ↑, Precio ↓), conmutador lista/cuadrícula, chips de filtro por ocasión (Todas, …, Sin ocasión). Pista: "Arriba lo que más quieres. Arrastra para reordenar."
5. **Lista:** filas de 76 px: número de orden, miniatura 56, nombre (1 línea, elipsis), meta "precio · ocasión · nota", "Sugerido por X" si `createdBy != owner`, asa de arrastre. Tocar la fila abre el detalle/edición.
   - **La prioridad ES el orden manual.** No hay campo de prioridad. El arrastre solo está activo con "Mi orden" y sin filtro.
   - Cuadrícula: 3 columnas, imagen cuadrada, nº de orden en esquina, nombre 2 líneas, precio.

### 8.3 Tablero (del otro, girado)
- **Sus deseos** (solo lectura, en su orden) con botón regalo por elemento → "Regalado".
- **Tus sugerencias · N** pendientes: etiqueta "Pendiente", editar y borrar.
- **Tus sorpresas para [otro]** (candado "Solo tú"): contenido completo, enlace, botón "Regalado" y avisos de duplicado debajo:
  - **Mismo producto** (naranja, icono alerta): "Es el mismo producto que uno de su lista".
  - **Puede que sea parecido** (gris, discreto): "Puede que sea parecido a «X», regalada en 2025".
- **Tus ideas sobre [otro]:** campo rápido "Apunta una idea…" + filas con botón "A sorpresa".

### 8.4 Detección de duplicados (cliente, solo para quien prepara la sorpresa)
Comparar la sorpresa contra: deseos del destinatario (activos y pendientes), mis otras sorpresas para él/ella, e histórico donde `recipient` = destinatario.
- **Mismo:** URL normalizada igual (quitar query/fragment, `www`, barra final; en Amazon extraer el ASIN de `/dp/XXXXXXXXXX` o `/gp/product/…`).
- **Parecido:** nombres normalizados (minúsculas, sin tildes ni stopwords) con similitud Jaccard de tokens ≥ 0.5 o distancia de Levenshtein relativa ≤ 0.3.
- Mostrar también en el formulario mientras se escribe el nombre.

### 8.5 Formulario Añadir / Editar
Pantalla completa, cabecera con ✕, "Nuevo" y botón **Guardar** (con el color de destino).
- Bloque superior: imagen 92 px + campos Nombre (18 px, negrita) y Precio (opcional, formato `es-ES`).
- Aviso de duplicado bajo el nombre (si aplica y es para el otro).
- Fuentes de imagen (fila de 5 iconos): **Cámara** (`<input type=file accept=image/* capture=environment>`), **Galería**, **Pegar** (Clipboard API `read()`), **URL**, **Buscar** → abre `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(nombre)}` en pestaña nueva.
- Filas: **Para** (Para mí / Para [otro]); si es para el otro, **Tipo**: Sugerencia · Sorpresa · Idea privada, con ayuda de una línea (p. ej. "[Otro] solo verá «Sorpresa · Reyes 2027 · 6 ene»"). **Enlace**, **Ocasión** (selector solo con ocasiones NO archivadas + "Nueva" en línea), **Notas**.
- Idea privada: solo usa texto (ocultar imagen/precio/enlace o guardarlos como notas).
- **Desde otras apps (share target):** manifest con `share_target` (`method: POST`, `enctype: multipart/form-data`, params `title`, `text`, `url`, `files: image/*`). El service worker intercepta el POST, guarda los datos en IndexedDB/Cache y redirige a `#/nuevo?shared=1`. Rellenar: nombre ← `title` o primera línea de `text`; enlace ← `url` o primera URL encontrada en `text`; precio ← regex de importe en `text` (`/(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})?)\s?€/`); imagen ← fichero compartido. Mostrar "Rellenado desde un enlace compartido".

### 8.6 Confirmar "Regalado"
Hoja inferior: miniatura, "¿Regalado?", "[nombre] · para [persona]", fila **Fecha de entrega** (input date, por defecto hoy), "Pasará al histórico de los dos.", botones Cancelar / **Marcar regalado**.

### 8.7 Ficha (tipo carnet)
- Tarjeta con cabecera del color de acento: "CARNET DE GUSTOS", nombre, avatar.
- Fila de tallas en 3 celdas: Ropa · Calzado · Anillo (tocar para editar si es mía).
- Filas: **Colores** (con muestra de color), **Marcas**, **No quiero**, **Ya tengo**.
  - Plegadas: primeros 3 elementos + pastilla "+N" + flecha.
  - Al tocar: se despliega la lista completa como chips. En mi ficha cada chip tiene ✕ y hay un chip "Añadir" con input. En la del otro, solo lectura.
- Pie: "Actualizado el [fecha]".
- Al girar, la ficha también gira (ver animaciones).

### 8.8 Histórico (común)
- Filtros: Persona, Ocasión, Fechas. Agrupar: **Por año** / **Por ocasión**.
- Fila: miniatura 48 sobre el tinte del destinatario con su mini avatar, nombre (+ icono regalo si fue sorpresa), meta "**Para X** (en su color) · de Y · ocasión", fecha de entrega a la derecha (tocar → editar fecha).
- Las sorpresas aparecen con el contenido completo.

### 8.9 Ajustes
Menú: perfil (avatar + nombre), **Personalizar** (resumen "Ambiente · color · fondo"), **Ocasiones** (resumen "Próxima: X, en N días"), **Cerrar sesión**.

### 8.10 Ajustes › Personalizar
Vista previa en franja (avatar, "Deseos de [nombre]", frase) y filas compactas (etiqueta a la izquierda, valor elegido debajo en gris, controles a la derecha; las filas largas bajan a otra línea, sin scroll horizontal):
- **Avatar:** Inicial / Foto / Icono.
- **Nombre** y **Frase** (opcional).
- **Color:** 10 colores (Terracota `#C24A36`, Frambuesa `#B8456B`, Ámbar `#B86B1F`, Caramelo `#8C6A2F`, Salvia `#3F7D6E`, Azul `#2F5E9E`, Petróleo `#2E6E8C`, Pizarra `#5B6470`, Ciruela `#A3476F`, Lavanda `#6E4A9A`) + "otro" (selector de color). El del otro aparece deshabilitado con su inicial.
- **Ambiente:** Limpio, Álbum, Fiesta, Pastelería, Pixel, Acuarela. Texto: "Mantén pulsado para ver una vista previa".
  - **Mantener pulsado (500 ms):** se oscurece la pantalla y aparece una tarjeta flotante con el tablero propio en miniatura con ese ambiente aplicado. Al soltar se cierra. Tocar = elegir.
- **Fondo:** Liso, Puntos, Rayas, Imagen.
- **Títulos:** Redondeada (Nunito 900), Elegante (Fraunces itálica), A mano (Caveat).
- **Tu lista:** vista por defecto Lista / Cuadrícula.

### 8.11 Ajustes › Ocasiones
- Pestañas **Próximas · N** / **Archivadas · N**, botón "+".
- Próximas ordenadas de la más cercana a la más lejana, agrupadas por año. Fila: bloque de fecha (día + mes; relleno de acento si faltan ≤ 28 días), nombre, icono "se repite cada año" si `yearly`, "En N días · N deseos".
- **Archivado automático:** una ocasión con fecha < hoy pasa a Archivadas (calculado en cliente, no hace falta campo). Las archivadas no salen en el selector del formulario, pero sí en los filtros del Histórico.
- **Ocasiones anuales:** si una ocasión `yearly` está archivada y no existe la del año siguiente (mismo nombre base y día/mes), crearla al cargar (idempotente: id determinista, p. ej. `${slug}-${año}`).
- El formulario de ocasión: nombre, fecha, "Se repite cada año".

## 9. Sistema visual

### Tokens base
```
--bg: #FFFAF6            (fondo, tema del usuario; el del otro p. ej. #FAF6FC)
--ink: #3B2B2B           --muted: #735E5A        --line: #EDE1DA
--accent: <color del usuario>      --accent-text: versión oscurecida si hace falta para 4.5:1
--tint: accent al ~15% sobre blanco       --soft: accent al ~10%
Radios: 12 (miniaturas), 16–22 (bloques), pastillas 999
Fuente UI: Nunito 400/600/700/800/900 · Títulos: según ajuste
Objetivos táctiles ≥ 44 px · Contraste texto ≥ 4.5:1
```
- Estilo plano e integrado: filas con separadores finos, **sin tarjetas con sombra** por todas partes. Evitar el aspecto "plantilla IA" (degradados, emojis, bordes de color a la izquierda).
- Iconos: trazo 2 px estilo Lucide (incluir los SVG en el bundle, no CDN).
- Acentos derivados: generar `--tint`, `--soft` y `--accent-text` a partir del color elegido (mezcla en OKLCH o HSL) para que cualquier color personalizado funcione.

### Ambientes
Cada ambiente es una capa de estilo + decoración que **siempre usa el color de acento del usuario**. Implementar como `data-ambiente="…"` en la raíz del tablero/ficha, con CSS y componentes decorativos propios. No cambian los datos ni la estructura.

| Ambiente | Qué cambia |
|---|---|
| **Limpio** | Por defecto, el descrito arriba. |
| **Álbum** | Fondo papel con puntos; título en Caveat 36 px; deseos como polaroids (marco blanco, sombra suave, giro ±2°, cinta de washi en tinte), nombre en Caveat, "nº N"; franja de sorpresas con borde discontinuo. Mejor en cuadrícula de 2 columnas. |
| **Fiesta** | Título grande (30 px, 900); números en círculos de color (acento, dorado `#E9B949`, coral `#F09A86`) girados; miniaturas con marco de color y giro ±4°; precio en pastilla; confeti estático en cabecera y bordes; **explosión de confeti** al añadir/aceptar/regalar; franja "¡N sorpresas para ti!". |
| **Pastelería** | Toldo a rayas rosa empolvado `#F7D4C9` / crema `#FFF9F5` con borde festoneado; ilustraciones planas claras (magdalena, tarta, macarons, dónut, piruleta, caramelo) en bordes y esquinas; la lista va en una "vitrina" blanca casi opaca; estante con pasteles sobre la barra inferior; números como gominolas pastel muy claras (`#FBD9CF`, `#EAE0F5`, `#FBEDC4`, cifra en `--muted`); miniaturas con glaseado y virutas; separadores festoneados; sorpresas: "N sorpresas en el horno". Colores suaves, contornos casi imperceptibles. |
| **Acuarela** | Fondo papel; manchas difuminadas del acento detrás de la cabecera; título y números en Fraunces itálica; miniaturas con forma orgánica irregular y mancha detrás; separadores como trazo de pincel; precio en el acento. |
| **Pixel** | Fuentes "Press Start 2P" (títulos, etiquetas) y "VT323" (texto); fondo con cuadrícula de 8 px muy tenue; bordes pixelados (box-shadow escalonado); lista como "INVENTARIO" con casillas, etiqueta "#N", precio con moneda pixelada; barra de bloques con los días hasta la ocasión; sorpresas como "N COFRES SORPRESA"; al conseguir algo, cuadro de diálogo "¡OBJETO CONSEGUIDO!". Todo pixel art original (nada de franquicias). |

Las ilustraciones (Pastelería, Pixel) deben ser SVG propios en `src/assets/ambientes/` con colores parametrizables (`currentColor` o variables CSS). El usuario puede aportar assets propios más adelante: dejar los decorados aislados en un componente por ambiente para sustituirlos fácilmente.

## 10. Animaciones

Respetar `prefers-reduced-motion` (sustituir por fundidos cortos).

| Animación | Especificación |
|---|---|
| **Girar (Tablero y Ficha)** | Contenedor con `perspective: 1600px`; tarjeta con `transform-style: preserve-3d` y dos caras (`backface-visibility: hidden`, la trasera con `rotateY(180deg)`). Transición `transform 750ms cubic-bezier(0.3, 1.3, 0.5, 1)` (con ligero rebote). Eje vertical (`rotateY`). La barra inferior no gira: el icono de Girar rota 180° y cambian la inicial del mini avatar y el color de la pestaña activa. *Valores por defecto; el usuario puede ajustarlos tras probar el prototipo.* |
| Regalado | La fila se encoge y "vuela" al icono de Histórico, que da un bote; celebración según ambiente. |
| Aceptar / descartar sugerencia | Aceptar: se desliza hacia la lista y se inserta al final. Descartar: sale deslizando lateralmente. |
| Abrir sorpresa | Cuando llega la fecha de la ocasión, la franja tiembla suavemente. La revelación ocurre al marcarla como regalada (pasa al histórico con contenido). |
| Reordenar | Fila levantada con sombra al arrastrar; los números se actualizan con un pequeño salto. |
| Añadir | El formulario crece desde el botón "+" (View Transitions API si está disponible). |
| Vista previa de ambiente | Tarjeta que escala desde 0.9 y aparece en 180 ms; fondo oscurecido. |

## 11. PWA y offline

- Manifest: `name: "WishTogether"`, `display: standalone`, `orientation: portrait`, `theme_color` = acento, `background_color: #FFFAF6`, iconos 192/512 + maskable, `lang: es`, `share_target`.
- Precachear el shell; Firestore con `persistentLocalCache` para leer sin conexión y encolar escrituras.
- `start_url` y `scope` con la base de GitHub Pages.

## 12. Estructura sugerida

```
src/
  firebase.ts            init + auth + firestore
  data/                  repos: wishes.ts, surprises.ts, teasers.ts, occasions.ts, history.ts, users.ts
  logic/                 order.ts (fractional index), duplicates.ts, occasions.ts (archivado/anuales), share.ts (parseo)
  ui/
    components/          Avatar, Thumb, Row, Chip, Segmented, Sheet, BottomNav, FlipCard, Toast
    screens/             Login, Board, BoardPartner, Form, Ficha, History, Settings, Personalize, Occasions
    ambientes/           Limpio, Album, Fiesta, Pasteleria, Acuarela, Pixel (decorado + CSS)
  sw.ts                  service worker (share target)
firestore.rules
firestore.indexes.json
.github/workflows/deploy.yml
```

## 13. Orden de implementación

1. Proyecto Vite + PWA + deploy a Pages funcionando con una página vacía.
2. Auth Google + lista blanca + perfil `users/{uid}`.
3. Reglas de Firestore + tests con emulador (**antes** de construir pantallas con datos).
4. Tablero propio: deseos, orden manual, filtros, vistas lista/cuadrícula.
5. Formulario (sin share target), imágenes.
6. Girar + tablero del otro: sugerencias, sorpresas (+ teasers), ideas, regalado, duplicados.
7. Histórico.
8. Ficha.
9. Ocasiones (archivado, anuales) y Ajustes / Personalizar (acento derivado).
10. Share target.
11. Ambientes (Limpio → Fiesta → Pixel → Pastelería → Álbum → Acuarela) y vista previa con pulsación larga.
12. Animaciones y pulido; `prefers-reduced-motion`; revisión de contraste.

## 14. Criterios de aceptación clave

- [ ] Con dos cuentas reales: B nunca puede obtener nombre, precio, imagen, enlace ni notas de una sorpresa que A le prepara (verificado también llamando a Firestore directamente desde la consola del navegador de B).
- [ ] Las ideas privadas y los avisos de duplicado de A no son accesibles para B.
- [ ] Reordenar persiste y se refleja en tiempo real en el móvil del otro.
- [ ] Compartir un enlace desde Amazon (Android) abre el formulario relleno.
- [ ] Las ocasiones pasadas se archivan solas y las anuales generan la del año siguiente sin duplicarse.
- [ ] La app se instala y abre sin conexión mostrando los últimos datos.
- [ ] Todos los textos en español; solo modo claro; usable a 360 px de ancho.
