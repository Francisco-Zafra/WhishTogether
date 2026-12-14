import { describe, expect, it } from 'vitest';
import { findDuplicate, namesSimilar, normalizeUrl, type DupSource } from './duplicates';
import { orderBetween, orderForMove, orderAtEnd } from './order';
import { daysUntil, isArchived, missingYearly, occasionLabel, yearlyId } from './occasions';
import { parseShared, parseEuroAmount } from './share';
import { contrast, deriveTheme, PALETTE } from './color';
import { cleanUrl, ensureProtocol, formatPrice, parsePriceInput, formatDayMonth } from './format';
import { commonOccasion, ordersAfterSeparate, packSummary, piecesByPack, topLevel } from './packs';
import type { Wish } from '../types';
import { cleanRoom, commonRoom, homeListText, roomCounts, roomIcon, roomOptions } from './home';

describe('normalizeUrl', () => {
  it('quita query, fragment, www y barra final', () => {
    expect(normalizeUrl('https://www.example.com/a/b/?x=1#y')).toBe('example.com/a/b');
    expect(normalizeUrl('example.com/a/b')).toBe('example.com/a/b');
  });
  it('extrae el ASIN de Amazon', () => {
    expect(normalizeUrl('https://www.amazon.es/Sony-WH-1000XM5/dp/B09Y2MYL5C/ref=sr_1_1?k=x')).toBe('amazon:B09Y2MYL5C');
    expect(normalizeUrl('https://amazon.es/gp/product/b09y2myl5c')).toBe('amazon:B09Y2MYL5C');
    expect(normalizeUrl('amazon.es/dp/B09Y2MYL5C')).toBe('amazon:B09Y2MYL5C');
  });
  it('saca la URL de un texto compartido', () => {
    expect(normalizeUrl('Calentador de manos 3000mAH https://amzn.eu/d/0eptisHX')).toBe('amzn.eu/d/0eptisHX');
    expect(cleanUrl('YOOKESEN Calentador, Golf, Camping https://amzn.eu/d/0eptisHX')).toBe('https://amzn.eu/d/0eptisHX');
    expect(ensureProtocol('Calentador https://amzn.eu/d/x.')).toBe('https://amzn.eu/d/x');
    expect(ensureProtocol('example.com/a')).toBe('https://example.com/a');
  });
  it('vacío → null', () => {
    expect(normalizeUrl('')).toBeNull();
    expect(normalizeUrl(undefined)).toBeNull();
  });
});

describe('duplicados', () => {
  const sources: DupSource[] = [
    { id: '1', kind: 'wish', name: 'Kindle Paperwhite', url: 'https://www.amazon.es/dp/B0CFPJYX7P?tag=a' },
    { id: '2', kind: 'history', name: 'Bufanda de lana merino', year: 2025 },
  ];
  it('mismo producto por URL', () => {
    const m = findDuplicate({ name: 'Lector', url: 'https://amazon.es/Kindle/dp/B0CFPJYX7P/' }, sources);
    expect(m?.level).toBe('same');
    expect(m?.source.id).toBe('1');
  });
  it('parecido por nombre', () => {
    const m = findDuplicate({ name: 'Bufanda de lana gruesa' }, sources);
    expect(m?.level).toBe('similar');
    expect(m?.source.id).toBe('2');
  });
  it('sin coincidencias', () => {
    expect(findDuplicate({ name: 'Monstera grande' }, sources)).toBeNull();
  });
  it('similitud por Levenshtein con tildes', () => {
    expect(namesSimilar('Cafetera Hario V60', 'cafetera hário v-60')).toBe(true);
    expect(namesSimilar('Auriculares Sony', 'Lámpara de lectura')).toBe(false);
  });
});

describe('orden fraccionario', () => {
  it('entre vecinos', () => {
    expect(orderBetween(1024, 2048)).toBe(1536);
    expect(orderBetween(undefined, 1024)).toBe(0);
    expect(orderBetween(1024, undefined)).toBe(2048);
    expect(orderAtEnd([1, 5, 3])).toBe(5 + 1024);
  });
  it('mover a otra posición', () => {
    const orders = [1024, 2048, 3072, 4096];
    expect(orderForMove(orders, 3, 0).order).toBe(0);
    expect(orderForMove(orders, 0, 3).order).toBe(4096 + 1024);
    expect(orderForMove(orders, 0, 1).order).toBe((2048 + 3072) / 2);
  });
  it('detecta falta de precisión', () => {
    expect(orderForMove([1, 1 + 1e-7, 5], 2, 1).rebalance).toBe(true);
  });
});

describe('ocasiones', () => {
  const today = new Date(2026, 11, 9);
  it('días y archivado', () => {
    expect(daysUntil(new Date(2027, 0, 6), today)).toBe(28);
    expect(isArchived(new Date(2026, 11, 8), today)).toBe(true);
    expect(isArchived(new Date(2026, 11, 9), today)).toBe(false);
  });
  it('etiqueta', () => {
    expect(occasionLabel({ name: 'Reyes', date: new Date(2027, 0, 6), yearly: true })).toBe('Reyes 2027');
    expect(occasionLabel({ name: 'Boda de Ana', date: new Date(2027, 0, 6), yearly: false })).toBe('Boda de Ana');
  });
  it('genera la anual siguiente una sola vez', () => {
    const list = [
      { id: 'a', name: 'Cumpleaños de Elena', date: new Date(2026, 2, 14), yearly: true },
      { id: 'b', name: 'Cumpleaños de Elena', date: new Date(2025, 2, 14), yearly: true },
      { id: 'c', name: 'Boda', date: new Date(2026, 5, 1), yearly: false },
    ];
    const res = missingYearly(list, today);
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe(yearlyId('Cumpleaños de Elena', 2027));
    expect(res[0].id).toBe('cumpleanos-de-elena-2027');
    expect(res[0].date.getFullYear()).toBe(2027);
    // idempotente
    expect(missingYearly([...list, res[0]], today)).toHaveLength(0);
  });
  it('salta varios años si hace falta', () => {
    const res = missingYearly([{ id: 'x', name: 'Navidad', date: new Date(2022, 11, 25), yearly: true }], today);
    expect(res[0].date.getFullYear()).toBe(2026);
  });
});

describe('share target', () => {
  it('Amazon: texto con nombre, precio y URL', () => {
    const r = parseShared({
      title: '',
      text: 'Sony WH-1000XM5 Auriculares inalámbricos 329,00 €\nhttps://amzn.eu/d/abc123',
    });
    expect(r.url).toBe('https://amzn.eu/d/abc123');
    expect(r.name).toContain('Sony WH-1000XM5');
    expect(r.price).toBe(32900);
  });
  it('title y url explícitos', () => {
    const r = parseShared({ title: 'Kindle', url: 'https://amazon.es/dp/B0CFPJYX7P', text: 'Precio 1.299 €' });
    expect(r).toEqual({ name: 'Kindle', url: 'https://amazon.es/dp/B0CFPJYX7P', price: 129900 });
  });
  it('importes', () => {
    expect(parseEuroAmount('1.299,99')).toBe(129999);
    expect(parseEuroAmount('35')).toBe(3500);
  });
});

describe('color', () => {
  it('accentText y accentStrong cumplen 4.5:1 para toda la paleta', () => {
    for (const p of PALETTE) {
      const t = deriveTheme(p.hex);
      expect(contrast(t.accentStrong, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.accentText, t.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.accentText, t.tint)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('funciona con colores claros personalizados', () => {
    const t = deriveTheme('#F6D36B');
    expect(contrast(t.accentStrong, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('formato', () => {
  it('precios', () => {
    expect(formatPrice(32900)).toBe('329 €');
    expect(formatPrice(3550)).toBe('35,50 €');
    expect(parsePriceInput('38,00 €')).toBe(3800);
    expect(parsePriceInput('1.299,90')).toBe(129990);
    expect(parsePriceInput('1.299')).toBe(129900);
    expect(parsePriceInput('12.5')).toBe(1250);
    expect(parsePriceInput('')).toBeUndefined();
  });
  it('fechas', () => {
    expect(formatDayMonth(new Date(2027, 0, 6))).toBe('6 ene');
  });
});

describe('packs', () => {
  const w = (id: string, order: number, extra: Partial<Wish> = {}): Wish => ({
    id, owner: 'a', createdBy: 'a', status: 'active', name: id, currency: 'EUR', order, ...extra,
  });
  it('las piezas no salen sueltas y se agrupan por pack, en orden', () => {
    const list = [w('pk', 5, { kind: 'pack' }), w('b', 9, { packId: 'pk' }), w('a', 2, { packId: 'pk' }), w('x', 7)];
    expect(topLevel(list).map((x) => x.id)).toEqual(['pk', 'x']);
    expect(piecesByPack(list).get('pk')?.map((x) => x.id)).toEqual(['a', 'b']);
  });
  it('resumen: suma los precios conocidos y toma hasta 4 fotos', () => {
    expect(packSummary([{ price: 1200 }, { price: 800, imageUrl: 'i1' }, {}])).toEqual({ count: 3, price: 2000, images: ['i1'] });
    expect(packSummary([{}, {}]).price).toBeUndefined();
    expect(packSummary(Array.from({ length: 6 }, (_, i) => ({ imageUrl: `i${i}` }))).images).toHaveLength(4);
  });
  it('ocasión común solo si todas coinciden', () => {
    expect(commonOccasion([{ occasionId: 'nav' }, { occasionId: 'nav' }])).toBe('nav');
    expect(commonOccasion([{ occasionId: 'nav' }, {}])).toBeUndefined();
  });
  it('al separar, las piezas quedan entre el pack y el siguiente', () => {
    expect(ordersAfterSeparate(1000, 2000, 4)).toEqual([1000, 1250, 1500, 1750]);
    const end = ordersAfterSeparate(1000, undefined, 2);
    expect(end[0]).toBe(1000);
    expect(end[1]).toBeGreaterThan(1000);
  });
});

describe('casa: habitaciones', () => {
  it('reconoce habitaciones sin importar mayúsculas ni tildes', () => {
    expect(cleanRoom('  salon ')).toBe('Salón');
    expect(cleanRoom('BAÑO')).toBe('Baño');
    expect(cleanRoom('sala  de juegos')).toBe('Sala de juegos');
    expect(cleanRoom('   ')).toBeUndefined();
    expect(cleanRoom('despacho', ['Despacho'])).toBe('Despacho');
  });

  it('elige icono por nombre y uno genérico para las inventadas', () => {
    expect(roomIcon('Salón')).toBe('sofa');
    expect(roomIcon('cocina')).toBe('utensils');
    expect(roomIcon('Sala de juegos')).toBe('home');
  });

  it('cuenta las cosas por habitación y añade las nuevas al final', () => {
    const items = [{ room: 'Cocina' }, { room: 'cocina' }, { room: 'Despacho' }, {}];
    expect(roomCounts(items)).toEqual([{ room: 'Cocina', count: 2 }, { room: 'Despacho', count: 1 }]);
    expect(roomOptions(items).slice(-1)).toEqual(['Despacho']);
  });

  it('un pack toma la habitación solo si todas sus piezas la comparten', () => {
    expect(commonRoom([{ room: 'Cocina' }, { room: 'Cocina' }])).toBe('Cocina');
    expect(commonRoom([{ room: 'Cocina' }, { room: 'Baño' }])).toBeUndefined();
    expect(commonRoom([{ room: 'Cocina' }, {}])).toBeUndefined();
  });

  it('el texto para compartir lleva precio, enlace y las piezas de los packs', () => {
    const w = (o: Partial<Wish>): Wish => ({ id: 'x', owner: 'casa', createdBy: 'a', status: 'active', name: '', currency: 'EUR', order: 0, ...o });
    const items = [
      w({ id: 'a', name: 'Sofá', price: 89900, room: 'Salón', url: 'https://ej.com/sofa' }),
      w({ id: 'p', name: 'Menaje', kind: 'pack' }),
    ];
    const pieces = new Map([['p', [w({ name: 'Sartenes', price: 1200, packId: 'p' }), w({ name: 'Vasos', packId: 'p' })]]]);
    const text = homeListText(items, pieces);
    expect(text.split('\n')[0]).toBe('Nuestra casa');
    expect(text).toContain('1. Sofá · 899');
    expect(text).toContain('(Salón)');
    expect(text).toContain('https://ej.com/sofa');
    expect(text).toContain('2. Menaje · 12');
    expect(text).toContain('   - Vasos');
    expect(homeListText(items.slice(0, 1), pieces, 'Salón')).not.toContain('(Salón)');
  });
});
