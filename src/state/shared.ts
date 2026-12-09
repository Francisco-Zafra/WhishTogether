// Lee lo que el service worker guardó al recibir un "Compartir" desde otra app.
export const SHARE_CACHE = 'wt-share-target';
export const SHARE_DATA_KEY = '/__share/data.json';
export const SHARE_IMAGE_KEY = '/__share/image';

export interface SharedPayload {
  title?: string;
  text?: string;
  url?: string;
  image?: Blob;
}

export async function takeSharedPayload(): Promise<SharedPayload | null> {
  if (!('caches' in window)) return null;
  try {
    const cache = await caches.open(SHARE_CACHE);
    const dataRes = await cache.match(SHARE_DATA_KEY);
    if (!dataRes) return null;
    const data = (await dataRes.json()) as SharedPayload;
    const imgRes = await cache.match(SHARE_IMAGE_KEY);
    const image = imgRes ? await imgRes.blob() : undefined;
    await caches.delete(SHARE_CACHE);
    return { ...data, image: image && image.size > 0 ? image : undefined };
  } catch (e) {
    console.warn('No se pudo leer lo compartido', e);
    return null;
  }
}
