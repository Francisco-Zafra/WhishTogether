// Almacén de imágenes intercambiable.
//  - "inline" (por defecto): miniatura WebP comprimida (≤ 150 KB) guardada como data URL dentro
//    del documento de Firestore. No necesita Storage ni plan Blaze.
//  - "storage": redimensiona a 800 px (WebP ~0.8) y sube a Firebase Storage.
// Las URL externas (pegar enlace de imagen) se guardan tal cual en ambos casos.

export interface ImageStore {
  /** Guarda una imagen y devuelve la URL (o data URL) para `imageUrl`. */
  save(blob: Blob, opts: { uid: string; purpose: 'item' | 'avatar' | 'background' }): Promise<string>;
}

const INLINE_LIMIT = 150 * 1024;

async function loadBitmap(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(blob, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    } catch {
      /* cae al <img> */
    }
  }
  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(blob);
  });
}

export async function resizeImage(blob: Blob, maxSide: number, quality: number): Promise<Blob> {
  const bmp = await loadBitmap(blob);
  const w = 'naturalWidth' in bmp ? bmp.naturalWidth : bmp.width;
  const h = 'naturalHeight' in bmp ? bmp.naturalHeight : bmp.height;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', quality));
  if (out && out.type === 'image/webp') return out;
  // Safari antiguo no codifica WebP: JPEG como alternativa.
  return (await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality)))!;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as string);
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
}

export const inlineImageStore: ImageStore = {
  async save(blob, { purpose }) {
    let side = purpose === 'background' ? 900 : purpose === 'avatar' ? 192 : 480;
    let q = 0.78;
    for (let i = 0; i < 8; i++) {
      const out = await resizeImage(blob, side, q);
      const url = await blobToDataUrl(out);
      if (url.length <= INLINE_LIMIT) return url;
      side = Math.round(side * 0.8);
      q = Math.max(0.45, q - 0.07);
    }
    throw new Error('La imagen es demasiado grande');
  },
};

export const storageImageStore: ImageStore = {
  async save(blob, { uid, purpose }) {
    const { getStorage, ref, uploadBytes, getDownloadURL } = await import('firebase/storage');
    const { app } = await import('../firebase');
    const out = await resizeImage(blob, purpose === 'avatar' ? 256 : purpose === 'background' ? 1200 : 800, 0.8);
    const ext = out.type === 'image/webp' ? 'webp' : 'jpg';
    const r = ref(getStorage(app), `images/${uid}/${crypto.randomUUID()}.${ext}`);
    await uploadBytes(r, out, { contentType: out.type, cacheControl: 'public, max-age=31536000' });
    return await getDownloadURL(r);
  },
};

export const imageStore: ImageStore =
  import.meta.env.VITE_IMAGE_STORE === 'storage' ? storageImageStore : inlineImageStore;
