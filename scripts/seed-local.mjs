// Siembra la BD de prueba en el emulador de Firestore (lo lanza `npm run dev:local`).
// Usuarios: ana y luis. Las reglas se saltan solo para sembrar.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, doc, setDoc } from 'firebase/firestore';

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
const env = await initializeTestEnvironment({
  projectId: 'demo-wishtogether',
  firestore: { host, port: Number(port) },
});

const ANA = 'ana';
const LUIS = 'luis';
const now = new Date();
const day = 86400000;
const at = (d) => Timestamp.fromDate(d);
const inDays = (n) => at(new Date(now.getTime() + n * day));
const yearDate = (m, d) => {
  const x = new Date(now.getFullYear(), m - 1, d, 12);
  if (x < now) x.setFullYear(x.getFullYear() + 1);
  return at(x);
};

const ficha = (sizes, colors, brands, dontWant, alreadyHave) => ({
  sizes,
  colors,
  lists: [
    { id: 'brands', title: 'Marcas', items: brands },
    { id: 'dontWant', title: 'No quiero', items: dontWant },
    { id: 'alreadyHave', title: 'Ya tengo', items: alreadyHave },
  ],
  updatedAt: at(now),
});

const wish = (owner, order, name, extra = {}) => ({
  owner, createdBy: owner, status: 'active', name, order, currency: 'EUR',
  createdAt: at(now), updatedAt: at(now), ...extra,
});

await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  const set = (path, data) => setDoc(doc(db, path), data);

  await set('config/members', { uids: [ANA, LUIS], emails: ['ana@example.com', 'luis@example.com'] });

  await set(`users/${ANA}`, {
    name: 'Ana', avatar: { kind: 'initial' }, quote: 'Menos cosas, mejores cosas', accent: '#C24A36',
    ambiente: 'limpio', background: 'puntos', titleFont: 'redondeada', defaultView: 'list',
    ficha: ficha({ ropa: 'M', calzado: '38', anillo: '14' },
      [{ name: 'Verde salvia', hex: '#8FA98A' }, { name: 'Mostaza', hex: '#D4A72C' }],
      ['Sézane', 'Muji'], ['Perfumes', 'Bisutería dorada'], ['Kindle', 'AirPods']),
    updatedAt: at(now),
  });
  await set(`users/${LUIS}`, {
    name: 'Luis', avatar: { kind: 'initial' }, quote: '', accent: '#2F5E9E',
    ambiente: 'album', background: 'liso', titleFont: 'elegante', defaultView: 'grid',
    ficha: ficha({ ropa: 'L', calzado: '43', anillo: '' },
      [{ name: 'Azul marino', hex: '#1F2E4D' }],
      ['Patagonia', 'LEGO'], ['Corbatas'], ['PlayStation 5']),
    updatedAt: at(now),
  });

  // Ocasiones
  await set('occasions/navidad', { name: 'Navidad', date: yearDate(12, 25), yearly: true, createdBy: ANA, createdAt: at(now) });
  await set('occasions/cumple-luis', { name: 'Cumple de Luis', date: inDays(40), yearly: true, createdBy: ANA, createdAt: at(now) });
  await set('occasions/aniversario', { name: 'Aniversario', date: inDays(95), yearly: true, createdBy: LUIS, createdAt: at(now) });

  // Deseos de Ana
  await set('wishes/a1', wish(ANA, 1024, 'Cafetera de émbolo', { url: 'https://example.com/cafetera', price: 3490, occasionId: 'navidad' }));
  await set('wishes/a2', wish(ANA, 2048, 'Libro "La península de las casas vacías"', { price: 2290, notes: 'Tapa dura si puede ser' }));
  await set('wishes/a3', wish(ANA, 3072, 'Kit de cerámica'));
  await set('wishes/apack', { ...wish(ANA, 4096, 'Rincón de lectura'), kind: 'pack' });
  await set('wishes/ap1', wish(ANA, 1024, 'Lámpara de pinza', { packId: 'apack', price: 4500 }));
  await set('wishes/ap2', wish(ANA, 2048, 'Manta de lana', { packId: 'apack', price: 5900 }));
  // Sugerencia de Luis en la lista de Ana (pendiente de aceptar)
  await set('wishes/a-sug', { ...wish(ANA, 5120, 'Clases de escalada'), createdBy: LUIS, status: 'pending', notes: 'Creo que te encantaría' });

  // Deseos de Luis
  await set('wishes/l1', wish(LUIS, 1024, 'LEGO Torre Eiffel', { url: 'https://example.com/lego', price: 62999, occasionId: 'cumple-luis' }));
  await set('wishes/l2', wish(LUIS, 2048, 'Chaqueta cortavientos', { price: 12000, notes: 'Talla L, azul o negra' }));
  await set('wishes/l3', wish(LUIS, 3072, 'Vinilo de Vetusta Morla'));

  // Lista común de casa (owner 'casa'): la editan los dos
  const casa = (order, name, by, extra = {}) => ({ ...wish('casa', order, name, extra), createdBy: by });
  await set('wishes/c1', casa(1024, 'Sofá de tres plazas', ANA, { room: 'Salón', price: 89900, notes: 'Desenfundable, color claro' }));
  await set('wishes/c2', casa(2048, 'Robot aspirador', LUIS, { room: 'Entrada', url: 'https://example.com/robot', price: 29900 }));
  await set('wishes/c3', casa(3072, 'Plantas grandes', ANA, { room: 'Salón' }));
  await set('wishes/cpack', { ...casa(4096, 'Menaje', LUIS, { room: 'Cocina' }), kind: 'pack' });
  await set('wishes/c4', casa(5120, 'Toallas grandes', LUIS, { room: 'Baño', price: 4500 }));
  await set('wishes/c5', casa(6144, 'Estantería para libros', ANA, { room: 'Despacho' }));
  await set('wishes/cp1', casa(1024, 'Batería de sartenes', LUIS, { packId: 'cpack', price: 12000 }));
  await set('wishes/cp2', casa(2048, 'Juego de cuchillos', ANA, { packId: 'cpack', price: 7500 }));
  await set('wishes/cp3', casa(3072, 'Vajilla para 6', ANA, { packId: 'cpack' }));

  // Sorpresa de Ana para Luis: contenido privado + teaser visible para Luis
  await set('teasers/t1', { recipient: LUIS, createdBy: ANA, occasionId: 'cumple-luis', expectedDate: inDays(40), createdAt: at(now) });
  await set(`private/${ANA}/items/s1`, {
    kind: 'surprise', recipient: LUIS, name: 'Escapada a Asturias', price: 35000, occasionId: 'cumple-luis',
    teaserId: 't1', expectedDate: inDays(40), createdAt: at(now),
  });
  await set(`private/${ANA}/items/i1`, { kind: 'idea', recipient: LUIS, text: 'Curso de cocina japonesa', createdAt: at(now) });
  await set(`private/${LUIS}/items/i2`, { kind: 'idea', recipient: ANA, text: 'Algo de la librería de la plaza', createdAt: at(now) });

  // Histórico
  await set('history/h1', {
    recipient: ANA, giver: LUIS, name: 'Auriculares', price: 8900, occasionName: 'Navidad',
    deliveredAt: at(new Date(now.getFullYear() - 1, 11, 25, 12)), wasSurprise: false, createdAt: at(now),
  });
  await set('history/h3', {
    recipient: 'casa', giver: ANA, name: 'Cafetera italiana', price: 3500, from: 'Tía Carmen',
    deliveredAt: inDays(-20), wasSurprise: false, createdAt: at(now),
  });
  await set('history/h2', {
    recipient: LUIS, giver: ANA, name: 'Cena sorpresa', wasSurprise: true,
    deliveredAt: inDays(-60), createdAt: at(now),
  });
});

await env.cleanup();
console.log('BD de prueba sembrada: usuarios ana y luis.');
