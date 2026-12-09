/// <reference lib="webworker" />
// Service worker: precarga del shell, caché de fuentes y Web Share Target.
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { clientsClaim } from 'workbox-core';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision: string | null }> };

const SHARE_CACHE = 'wt-share-target';
const SHARE_DATA_KEY = '/__share/data.json';
const SHARE_IMAGE_KEY = '/__share/image';

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

const scope = new URL(self.registration.scope);
const base = scope.pathname; // p. ej. /WishTogether/

// La app usa hash router: cualquier navegación sirve index.html.
registerRoute(new NavigationRoute(createHandlerBoundToURL(`${base}index.html`), { denylist: [/share-target/] }));

// Fuentes de Google: CSS se revalida, ficheros de fuente se guardan.
registerRoute(({ url }) => url.origin === 'https://fonts.googleapis.com', new StaleWhileRevalidate({ cacheName: 'google-fonts-css' }));
registerRoute(({ url }) => url.origin === 'https://fonts.gstatic.com', new CacheFirst({ cacheName: 'google-fonts-files' }));

// Web Share Target: el manifest envía un POST multipart a `${base}share-target`.
self.addEventListener('fetch', (event: FetchEvent) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || url.origin !== scope.origin || !url.pathname.endsWith('/share-target')) return;
  event.respondWith(
    (async () => {
      try {
        const form = await event.request.formData();
        const data = {
          title: String(form.get('title') ?? ''),
          text: String(form.get('text') ?? ''),
          url: String(form.get('url') ?? ''),
        };
        const cache = await caches.open(SHARE_CACHE);
        await cache.put(SHARE_DATA_KEY, new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } }));
        const file = form.get('image');
        if (file && typeof file !== 'string' && file.size > 0) {
          await cache.put(SHARE_IMAGE_KEY, new Response(file, { headers: { 'Content-Type': file.type || 'image/*' } }));
        } else {
          await cache.delete(SHARE_IMAGE_KEY);
        }
      } catch (e) {
        console.error('Share target', e);
      }
      return Response.redirect(`${base}#/nuevo?shared=1`, 303);
    })(),
  );
});
