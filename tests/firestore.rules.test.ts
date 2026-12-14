import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  collection,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const ANA = 'ana';
const BEA = 'bea';
const EVE = 'eve'; // autenticada, pero no es miembro

let env: RulesTestEnvironment;

const as = (uid: string) => env.authenticatedContext(uid).firestore();
const when = Timestamp.fromDate(new Date('2027-01-06'));

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-wishtogether',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'config/members'), { uids: [ANA, BEA] });
    await setDoc(doc(db, 'users', BEA), { name: 'Bea', accent: '#C24A36' });
    await setDoc(doc(db, 'wishes/w1'), {
      owner: BEA, createdBy: BEA, status: 'active', name: 'Auriculares', order: 1024,
    });
    await setDoc(doc(db, 'private', ANA, 'items', 's1'), {
      kind: 'surprise', recipient: BEA, name: 'Viaje a Oporto',
    });
    await setDoc(doc(db, 'teasers/s1'), { recipient: BEA, createdBy: ANA, expectedDate: when });
    await setDoc(doc(db, 'history/h1'), {
      recipient: BEA, giver: ANA, name: 'Libro', deliveredAt: when, wasSurprise: false,
    });
  });
});

describe('privacidad de las sorpresas', () => {
  it('el destinatario no puede leer private/{otro}/…', async () => {
    await assertFails(getDoc(doc(as(BEA), 'private', ANA, 'items', 's1')));
    await assertFails(getDocs(collection(as(BEA), 'private', ANA, 'items')));
  });

  it('el dueño sí puede leer y escribir sus privados', async () => {
    await assertSucceeds(getDoc(doc(as(ANA), 'private', ANA, 'items', 's1')));
    await assertSucceeds(setDoc(doc(as(ANA), 'private', ANA, 'items', 'i2'), { kind: 'idea', name: 'x' }));
  });

  it('nadie puede escribir en los privados del otro', async () => {
    await assertFails(setDoc(doc(as(BEA), 'private', ANA, 'items', 'x'), { name: 'x' }));
  });

  it('un teaser no puede contener campos de contenido', async () => {
    const db = as(ANA);
    await assertFails(setDoc(doc(db, 'teasers/t2'), {
      recipient: BEA, createdBy: ANA, expectedDate: when, name: 'Viaje a Oporto',
    }));
    await assertFails(setDoc(doc(db, 'teasers/t3'), {
      recipient: BEA, createdBy: ANA, expectedDate: when, price: 300,
    }));
    await assertSucceeds(setDoc(doc(db, 'teasers/t4'), {
      recipient: BEA, createdBy: ANA, expectedDate: when, occasionId: 'reyes-2027',
    }));
  });

  it('tampoco se pueden añadir campos de contenido al actualizar un teaser', async () => {
    await assertFails(updateDoc(doc(as(ANA), 'teasers/s1'), { name: 'Viaje' }));
  });

  it('no se puede crear un teaser para uno mismo ni en nombre del otro', async () => {
    await assertFails(setDoc(doc(as(ANA), 'teasers/t5'), { recipient: ANA, createdBy: ANA, expectedDate: when }));
    await assertFails(setDoc(doc(as(ANA), 'teasers/t6'), { recipient: ANA, createdBy: BEA, expectedDate: when }));
  });

  it('el destinatario lee sus teasers filtrando por recipient', async () => {
    await assertSucceeds(getDocs(query(collection(as(BEA), 'teasers'), where('recipient', '==', BEA))));
    await assertSucceeds(getDoc(doc(as(BEA), 'teasers/s1')));
  });
});

describe('usuarios no autorizados', () => {
  it('no pueden leer nada', async () => {
    const db = as(EVE);
    await assertFails(getDoc(doc(db, 'users', BEA)));
    await assertFails(getDoc(doc(db, 'wishes/w1')));
    await assertFails(getDocs(collection(db, 'wishes')));
    await assertFails(getDoc(doc(db, 'teasers/s1')));
    await assertFails(getDoc(doc(db, 'history/h1')));
    await assertFails(getDocs(collection(db, 'occasions')));
    await assertFails(getDoc(doc(db, 'private', ANA, 'items', 's1')));
  });

  it('no pueden escribir', async () => {
    const db = as(EVE);
    await assertFails(setDoc(doc(db, 'users', EVE), { name: 'Eve', accent: '#123456' }));
    await assertFails(setDoc(doc(db, 'wishes/x'), {
      owner: EVE, createdBy: EVE, status: 'active', name: 'x', order: 1,
    }));
  });

  it('sin sesión no se lee ni la lista de miembros', async () => {
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'config/members')));
  });

  it('nadie puede escribir la lista de miembros', async () => {
    await assertFails(setDoc(doc(as(ANA), 'config/members'), { uids: [ANA, EVE] }));
  });
});

describe('deseos y sugerencias', () => {
  it('un miembro sugiere en la lista del otro como pendiente, no como activo', async () => {
    const db = as(ANA);
    await assertSucceeds(setDoc(doc(db, 'wishes/s2'), {
      owner: BEA, createdBy: ANA, status: 'pending', name: 'Taza', order: 0,
    }));
    await assertFails(setDoc(doc(db, 'wishes/s3'), {
      owner: BEA, createdBy: ANA, status: 'active', name: 'Taza', order: 0,
    }));
  });

  it('no se puede editar ni borrar un deseo ajeno sin regalarlo', async () => {
    await assertFails(updateDoc(doc(as(ANA), 'wishes/w1'), { name: 'Otro' }));
    await assertFails(deleteDoc(doc(as(ANA), 'wishes/w1')));
  });

  it('quien regala borra el deseo del otro en el mismo batch que crea history/{mismo id}', async () => {
    const db = as(ANA);
    const batch = writeBatch(db);
    batch.set(doc(db, 'history/w1'), {
      recipient: BEA, giver: ANA, name: 'Auriculares', deliveredAt: when, wasSurprise: false,
    });
    batch.delete(doc(db, 'wishes/w1'));
    await assertSucceeds(batch.commit());
  });

  it('no vale un history con otro giver', async () => {
    const db = as(ANA);
    const batch = writeBatch(db);
    batch.set(doc(db, 'history/w1'), {
      recipient: BEA, giver: BEA, name: 'Auriculares', deliveredAt: when, wasSurprise: false,
    });
    batch.delete(doc(db, 'wishes/w1'));
    await assertFails(batch.commit());
  });
});

describe('packs', () => {
  const piece = (id: string, order: number) =>
    setDoc(doc(as(BEA), 'wishes', id), { owner: BEA, createdBy: BEA, status: 'active', name: id, order });

  it('el dueño junta sus deseos en un pack', async () => {
    await piece('p1', 1);
    await piece('p2', 2);
    const db = as(BEA);
    const batch = writeBatch(db);
    batch.set(doc(db, 'wishes/pk'), { owner: BEA, createdBy: BEA, status: 'active', kind: 'pack', name: 'Kit', order: 1 });
    batch.update(doc(db, 'wishes/p1'), { packId: 'pk' });
    batch.update(doc(db, 'wishes/p2'), { packId: 'pk' });
    await assertSucceeds(batch.commit());
  });

  it('un pack no lleva enlace, foto ni precio propios', async () => {
    await assertFails(setDoc(doc(as(BEA), 'wishes/pk'), {
      owner: BEA, createdBy: BEA, status: 'active', kind: 'pack', name: 'Kit', order: 1, price: 100,
    }));
    await assertFails(setDoc(doc(as(BEA), 'wishes/pk'), {
      owner: BEA, createdBy: BEA, status: 'active', kind: 'otro', name: 'Kit', order: 1,
    }));
  });

  it('una sugerencia no puede ser un pack ni una pieza', async () => {
    await assertFails(setDoc(doc(as(ANA), 'wishes/s'), {
      owner: BEA, createdBy: ANA, status: 'pending', kind: 'pack', name: 'Kit', order: 1,
    }));
    await assertFails(setDoc(doc(as(ANA), 'wishes/s'), {
      owner: BEA, createdBy: ANA, status: 'pending', packId: 'w1', name: 'Té', order: 1,
    }));
  });

  it('el otro no puede meter deseos ajenos en un pack', async () => {
    await assertFails(updateDoc(doc(as(ANA), 'wishes/w1'), { packId: 'pk' }));
  });

  it('quien regala un pack de 4 piezas lo pasa al histórico en un batch', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'wishes/pk'), { owner: BEA, createdBy: BEA, status: 'active', kind: 'pack', name: 'Kit', order: 1 });
      for (const id of ['p1', 'p2', 'p3', 'p4']) {
        await setDoc(doc(db, 'wishes', id), { owner: BEA, createdBy: BEA, status: 'active', name: id, order: 1, packId: 'pk' });
      }
    });
    const db = as(ANA);
    const batch = writeBatch(db);
    batch.set(doc(db, 'history/pk'), {
      recipient: BEA, giver: ANA, name: 'Kit', deliveredAt: when, wasSurprise: false, pieceCount: 4,
    });
    for (const id of ['p1', 'p2', 'p3', 'p4']) {
      batch.set(doc(db, 'history', id), {
        recipient: BEA, giver: ANA, name: id, deliveredAt: when, wasSurprise: false, packId: 'pk',
      });
      batch.delete(doc(db, 'wishes', id));
    }
    batch.delete(doc(db, 'wishes/pk'));
    await assertSucceeds(batch.commit());
  });
});

describe('histórico', () => {
  it('solo se puede cambiar la fecha de entrega', async () => {
    const db = as(BEA);
    await assertSucceeds(updateDoc(doc(db, 'history/h1'), {
      deliveredAt: Timestamp.fromDate(new Date('2027-01-07')),
    }));
    await assertFails(updateDoc(doc(db, 'history/h1'), { name: 'Otro libro' }));
  });

  it('no se puede borrar', async () => {
    await assertFails(deleteDoc(doc(as(ANA), 'history/h1')));
  });

  it('no puedes registrarte un regalo a ti mismo', async () => {
    await assertFails(setDoc(doc(as(ANA), 'history/h2'), {
      recipient: ANA, giver: ANA, name: 'x', deliveredAt: when, wasSurprise: false,
    }));
  });
});

describe('perfiles', () => {
  it('el acento no puede coincidir con el del otro', async () => {
    await assertFails(setDoc(doc(as(ANA), 'users', ANA), { name: 'Ana', accent: '#c24a36' }));
    await assertSucceeds(setDoc(doc(as(ANA), 'users', ANA), { name: 'Ana', accent: '#7A6BB5' }));
  });

  it('no se puede escribir el perfil del otro', async () => {
    await assertFails(updateDoc(doc(as(ANA), 'users', BEA), { name: 'Hack' }));
  });
});

describe('casa (lista común)', () => {
  const casa = (extra: Record<string, unknown> = {}) => ({
    owner: 'casa', createdBy: ANA, status: 'active', name: 'Sofá', order: 1024, ...extra,
  });

  it('cualquiera de los dos crea, edita y borra lo de casa', async () => {
    await assertSucceeds(setDoc(doc(as(ANA), 'wishes/c1'), casa()));
    await assertSucceeds(updateDoc(doc(as(BEA), 'wishes/c1'), { name: 'Sofá cama', order: 2048 }));
    await assertSucceeds(deleteDoc(doc(as(BEA), 'wishes/c1')));
  });

  it('la habitación solo vale en lo de casa', async () => {
    await assertSucceeds(setDoc(doc(as(ANA), 'wishes/c1'), casa({ room: 'Salón' })));
    await assertFails(setDoc(doc(as(ANA), 'wishes/w9'), {
      owner: ANA, createdBy: ANA, status: 'active', name: 'Libro', order: 1, room: 'Salón',
    }));
    await assertFails(updateDoc(doc(as(BEA), 'wishes/c1'), { room: 'x'.repeat(41) }));
  });

  it('en casa no hay sugerencias pendientes', async () => {
    await assertFails(setDoc(doc(as(ANA), 'wishes/c1'), casa({ status: 'pending' })));
  });

  it('no se puede crear en nombre del otro ni cambiar el dueño', async () => {
    await assertFails(setDoc(doc(as(ANA), 'wishes/c1'), casa({ createdBy: BEA })));
    await assertSucceeds(setDoc(doc(as(ANA), 'wishes/c1'), casa()));
    await assertFails(updateDoc(doc(as(BEA), 'wishes/c1'), { owner: BEA }));
  });

  it('alguien de fuera no ve ni toca la lista de casa', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'wishes/c1'), casa()));
    await assertFails(getDoc(doc(as(EVE), 'wishes/c1')));
    await assertFails(deleteDoc(doc(as(EVE), 'wishes/c1')));
  });

  it('conseguido: pasa al histórico con «de parte de»', async () => {
    await assertSucceeds(setDoc(doc(as(ANA), 'wishes/c1'), casa()));
    const db = as(BEA);
    const batch = writeBatch(db);
    batch.set(doc(db, 'history/c1'), {
      recipient: 'casa', giver: BEA, name: 'Sofá', deliveredAt: when, wasSurprise: false, from: 'Tía Carmen',
    });
    batch.delete(doc(db, 'wishes/c1'));
    await assertSucceeds(batch.commit());
  });

  it('«de parte de» solo vale para casa', async () => {
    await assertFails(setDoc(doc(as(ANA), 'history/h3'), {
      recipient: BEA, giver: ANA, name: 'x', deliveredAt: when, wasSurprise: false, from: 'Tía Carmen',
    }));
  });
});
