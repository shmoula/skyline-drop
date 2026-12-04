import { describe, expect, it } from 'vitest';
import { cityKey, decodeCity, decodeCityAllowEmpty, displayName, encodeCity, foldName, type SharedCity } from '../../src/city/code';
import { BLOCKS, autoFill } from '../../src/game/blocks';
import type { City } from '../../src/game/city';
import { COLS, MAX_FLOORS } from '../../src/game/grid';
import { cityWith } from '../game/helpers';

const sample: SharedCity = { rules: 1, city: cityWith({ 0: 14, 7: 3, 19: 1 }), name: 'VASEK', score: 473 };

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const emptyCols = (n: number) => 'A'.repeat(n);
function mixed(cols: Record<number, number[]>): City {
  const blocks = Array.from({ length: COLS }, (_, i) => cols[i] ?? []);
  return { heights: blocks.map((b) => b.length), blocks };
}

describe('city code format 2', () => {
  const anna = (city: City): SharedCity => ({ rules: 1, city, name: 'ANNA', score: 0 });

  it('encodes a mixed column to the exact string and round-trips', () => {
    const s = anna(mixed({ 0: [0, 0, 0, 2, 1] }));
    const code = encodeCity(s);
    expect(code).toBe('2BFAxCB' + 'A'.repeat(19) + '.ANNA.0');
    expect(decodeCity(code)).toEqual(s);
  });

  it('round-trips 200 seeded random mixed cities', () => {
    let seed = 12345;
    const rnd = (n: number) => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed % n;
    };
    for (let k = 0; k < 200; k++) {
      const cols: Record<number, number[]> = {};
      for (let c = 0; c < COLS; c++) {
        const h = rnd(MAX_FLOORS + 1);
        const col: number[] = [];
        while (col.length < h) col.push(rnd(3) === 0 && col.length > 0 ? col[col.length - 1]! : rnd(BLOCKS.length));
        cols[c] = col;
      }
      if (Object.values(cols).every((c) => c.length === 0)) cols[0] = [0];
      const s = anna(mixed(cols));
      expect(decodeCity(encodeCity(s))).toEqual(s);
    }
  });

  it('accepts non-canonical runs but keys the city canonically', () => {
    const code = '2B' + 'CAA' + emptyCols(19) + '.ANNA.0'; // two separate A tokens, height 2
    const s = decodeCity(code)!;
    expect(s.city.blocks[0]).toEqual([0, 0]);
    expect(cityKey(s)).toBe('2B' + 'CAw' + emptyCols(19));
  });

  it.each([
    ['run past the height', '2B' + 'BAx' + emptyCols(19) + '.ANNA.0'],
    ['run char first', '2B' + 'Cx' + emptyCols(19) + '.ANNA.0'],
    ['unknown block index', '2B' + 'B' + A[BLOCKS.length] + emptyCols(19) + '.ANNA.0'],
    ['run length 15', '2B' + 'O' + 'B' + A[61] + emptyCols(19) + '.ANNA.0'],
    ['run length 16', '2B' + 'O' + 'B' + A[62] + emptyCols(19) + '.ANNA.0'],
    ['unknown block in a later token', '2B' + 'C' + 'A' + A[BLOCKS.length] + emptyCols(19) + '.ANNA.0'],
    ['height 15', '2B' + 'P' + 'A'.repeat(15) + emptyCols(19) + '.ANNA.0'],
    ['one column too few', '2B' + 'BA' + emptyCols(18) + '.ANNA.0'],
    ['trailing chars after column 20', '2B' + 'BA' + emptyCols(19) + 'A.ANNA.0'],
    ['unknown format', '3B' + 'BA' + emptyCols(19) + '.ANNA.0'],
  ])('rejects %s', (_, code) => expect(decodeCity(code)).toBeNull());

  it('never throws on random input', () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_.-';
    let seed = 99;
    for (let k = 0; k < 2000; k++) {
      let str = k % 2 ? '2B' : '';
      seed = (seed * 1664525 + 1013904223) >>> 0;
      for (let i = seed % 60; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        str += chars[seed % chars.length];
      }
      expect(() => decodeCityAllowEmpty(str)).not.toThrow();
    }
  });

  it('cityKey starts with 1 for legacy-shaped cities and 2 for mixed ones', () => {
    expect(cityKey(sample)[0]).toBe('1');
    expect(cityKey(anna(mixed({ 0: [0, 2] })))[0]).toBe('2');
  });
});

describe('city code format 1 compatibility', () => {
  it('encodes height 2 type 1 in column 0 as 1B CB AA*19', () => {
    const s: SharedCity = { rules: 1, city: cityWith({ 0: 2 }), name: '', score: 0 };
    expect(encodeCity(s).split('.')[0]).toBe('1B' + 'CB' + 'AA'.repeat(19));
  });
  it('re-encodes existing format-1 codes identically', () => {
    for (const t of [1, 2, 3]) {
      const code = '1B' + 'C' + A[t] + 'AA'.repeat(19) + '.VASEK.d5';
      expect(encodeCity(decodeCity(code)!)).toBe(code);
    }
    const code = encodeCity(sample);
    expect(encodeCity(decodeCity(code)!)).toBe(code);
  });
  it('decodes type 4..63 to the plain-1 look', () => {
    const code = '1B' + 'C' + A[63] + 'AA'.repeat(19) + '.ANNA.0';
    expect(decodeCity(code)!.city.blocks[0]).toEqual([0, 1]);
  });
});

describe('city code', () => {
  it('round-trips', () => expect(decodeCity(encodeCity(sample))).toEqual(sample));
  it('round-trips an empty name and score 0', () => {
    const s = { ...sample, name: '', score: 0 };
    expect(decodeCity(encodeCity(s))).toEqual(s);
  });
  it('always ends in a base-36 digit, even with an empty name', () => {
    const s = { ...sample, name: '', score: 0 };
    const code = encodeCity(s);
    expect(code).toMatch(/[0-9a-z]$/);
    expect(code).toContain('..');
    expect(decodeCity(code)).toEqual(s);
    expect(encodeCity(sample)).toMatch(/\.VASEK\.d5$/);
  });
  it('encodeCity drops trailing spaces so the code never ends in _', () => {
    expect(encodeCity({ ...sample, name: 'AB ' })).toMatch(/\.AB\.d5$/);
  });
  it('rejects an all-empty city, unless empty is allowed', () => {
    const empty: SharedCity = { ...sample, city: cityWith({}) };
    const code = encodeCity(empty);
    expect(decodeCity(code)).toBeNull();
    expect(decodeCityAllowEmpty(code)).toEqual(empty);
    expect(decodeCityAllowEmpty(encodeCity(sample))).toEqual(sample);
    expect(decodeCityAllowEmpty('junk')).toBeNull();
  });
  it('round-trips names with spaces', () => {
    const s = { ...sample, name: 'A B C' };
    expect(decodeCity(encodeCity(s))).toEqual(s);
  });
  it('is URL-safe and short', () => {
    const c = encodeCity({ ...sample, name: 'ABCDEFGHIJ', score: 999999 });
    expect(c).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(c.length).toBeLessThan(70);
  });
  it('starts with the literal format marker 1', () => expect(encodeCity(sample)[0]).toBe('1'));
  it('round-trips boundary values', () => {
    const city = cityWith({ 5: 14 });
    const s: SharedCity = { rules: 1, city, name: 'ABCDEFGHIJ', score: 999999 };
    expect(decodeCity(encodeCity(s))).toEqual(s);
  });
  it('keeps the plain family of each column', () => {
    const city = { heights: cityWith({ 3: 4, 6: 2 }).heights, blocks: cityWith({}).blocks };
    city.blocks[3] = autoFill('plain-3', 4);
    city.blocks[6] = autoFill('plain-2', 2);
    expect(decodeCity(encodeCity({ ...sample, city }))!.city.blocks).toEqual(city.blocks);
  });
  it.each([
    ['truncated', (c: string) => c.slice(0, 20)],
    ['newer format', (c: string) => '2' + c.slice(1)],
    ['unknown rules', (c: string) => c[0] + 'C' + c.slice(2)],
    ['height 15', (c: string) => c.slice(0, 2) + 'P' + c.slice(3)],
    ['type on empty column', (c: string) => c.slice(0, 5) + 'B' + c.slice(6)], // column 1 is empty in sample
    ['height 0 with type missing on built column', (c: string) => c.slice(0, 3) + 'A' + c.slice(4)],
    ['bad score', (c: string) => c.replace(/\.d5$/, '.-1')],
    ['upper-case score', (c: string) => c.replace(/\.d5$/, '.D5')],
    ['leading-zero score', (c: string) => c.replace(/\.d5$/, '.0d5')],
    ['empty score', (c: string) => c.replace(/\.d5$/, '.')],
    ['score over 999999', (c: string) => c.replace(/\.d5$/, '.lfls')],
    ['lower-case name', (c: string) => c.replace('.VASEK.', '.vasek.')],
    ['name too long', (c: string) => c.replace('.VASEK.', '.VASEKABCDEF.')],
    ['trailing-space name', (c: string) => c.replace('.VASEK.', '.VASEK_.')],
    ['old order (score first)', (c: string) => c.replace('.VASEK.d5', '.d5.VASEK')],
    ['extra segment', (c: string) => c + '.X'],
    ['junk', () => '%%%'],
    ['empty', () => ''],
  ])('rejects %s', (_, mangle) => expect(decodeCity(mangle(encodeCity(sample)))).toBeNull());

  it('folds names', () => {
    expect(foldName('Vašek')).toBe('VASEK');
    expect(foldName('  žluťoučký kůň 🐴 ')).toBe('ZLUTOUCKY ');
    expect(foldName('')).toBe('');
    expect(displayName('')).toBe('SOMEONE');
    expect(displayName('VASEK')).toBe('VASEK');
  });
  it('cityKey ignores name and score', () =>
    expect(cityKey(sample)).toBe(cityKey({ ...sample, name: 'X', score: 1 } as SharedCity)));
  it('cityKey differs for different cities', () =>
    expect(cityKey(sample)).not.toBe(cityKey({ ...sample, city: cityWith({ 1: 2 }) })));
});
