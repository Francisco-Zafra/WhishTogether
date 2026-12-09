import { describe, expect, it } from 'vitest';
import { userFrom } from './convert';

describe('ficha', () => {
  it('convierte las fichas antiguas en secciones', () => {
    const p = userFrom('ana', { name: 'Ana', ficha: { brands: ['Lego'], dontWant: ['Tazas'], colors: [{ name: 'Azul', hex: '#2F5E9E' }] } });
    expect(p.ficha.colors).toHaveLength(1);
    expect(p.ficha.lists).toEqual([
      { id: 'brands', title: 'Marcas', items: ['Lego'] },
      { id: 'dontWant', title: 'No quiero', items: ['Tazas'] },
      { id: 'alreadyHave', title: 'Ya tengo', items: [] },
    ]);
  });

  it('respeta las secciones propias, incluso si se han quitado todas', () => {
    expect(userFrom('ana', { ficha: { lists: [{ id: 'x', title: 'Libros', items: ['Dune', 3] }] } }).ficha.lists)
      .toEqual([{ id: 'x', title: 'Libros', items: ['Dune'] }]);
    expect(userFrom('ana', { ficha: { lists: [] } }).ficha.lists).toEqual([]);
  });

  it('una ficha nueva empieza con las tres secciones por defecto', () => {
    expect(userFrom('ana', {}).ficha.lists.map((l) => l.title)).toEqual(['Marcas', 'No quiero', 'Ya tengo']);
  });
});
