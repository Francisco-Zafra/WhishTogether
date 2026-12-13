import { describe, expect, it } from 'vitest';
import { findDuplicate, namesSimilar, normalizeUrl, type DupSource } from './duplicates';
import { orderBetween, orderForMove, orderAtEnd } from './order';
import { daysUntil, isArchived, missingYearly, occasionLabel, yearlyId } from './occasions';
import { parseShared, parseEuroAmount } from './share';
import { contrast, deriveTheme, PALETTE } from './color';
import { cleanUrl, ensureProtocol, formatPrice, parsePriceInput, formatDayMonth } from './format';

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
