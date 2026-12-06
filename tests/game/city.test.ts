import { describe, expect, it } from 'vitest';
import { autoFill, blockIndex, BLOCKS, FAMILIES } from '../../src/game/blocks';
import { dressColumn, generateCity, looksSeed, type City } from '../../src/game/city';
import { STAMPS, stampById } from '../../src/game/stamps';

const total = (c: City) => c.heights.reduce((a, b) => a + b, 0);
const familyOf = (col: readonly number[]) => (col.length ? BLOCKS[col[0]!]!.family : null);
const anything = () => true;
const opts = (seed: number, isClearable: (c: City) => boolean = anything) => ({ rngState: seed, buildingTypes: 3, isClearable });

describe('generated cities', () => {
  it('follow the level growth table when nothing needs removing', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (let level = 1; level <= 20; level++) {
        const { city } = generateCity(level, opts(seed));
        const occupied = city.heights.filter((h) => h > 0);
        expect(city.heights).toHaveLength(20);
        expect(occupied).toHaveLength(Math.min(8 + 2 * (level - 1), 18));
        const lo = Math.min(1 + Math.floor((level - 1) / 2), 14);
        const hi = Math.min(4 + level, 14);
        for (const h of occupied) {
          expect(h).toBeGreaterThanOrEqual(lo);
          expect(h).toBeLessThanOrEqual(hi);
        }
        city.heights.forEach((h, c) => {
          if (h > 0) {
            const family = familyOf(city.blocks[c]!);
            expect(family).not.toBeNull();
            // A stamp-dressed column may swap its bottom piece (e.g. the fortress gate).
            expect(city.blocks[c]!.slice(h >= 2 ? 1 : 0)).toEqual(autoFill(family!, h).slice(h >= 2 ? 1 : 0));
          }
          else expect(city.blocks[c]).toEqual([]);
        });
      }
    }
  });

  it('remove whole buildings, keeping the rest at full height, until the check passes', () => {
    const full = generateCity(12, opts(5)).city;
    const { city } = generateCity(12, opts(5, (c) => total(c) <= 60));
    expect(total(city)).toBeLessThanOrEqual(60);
    expect(total(city)).toBeGreaterThan(30); // fewest removals, not everything
    city.heights.forEach((h, c) => {
      if (h > 0) expect(h).toBe(full.heights[c]);
    });
  });

  it('lower a single building only when even one is too much', () => {
    const { city } = generateCity(12, opts(5, (c) => total(c) <= 2));
    expect(city.heights.filter((h) => h > 0)).toEqual([2]);
    const col = city.blocks[city.heights.findIndex((h) => h > 0)]!;
    expect(col).toHaveLength(2);
    expect(new Set(col.map((b) => BLOCKS[b]!.family)).size).toBe(1);
    city.heights.forEach((h, c) => expect(city.blocks[c]).toHaveLength(h));
  });

  it('keep one block per floor in every generated city', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (let level = 1; level <= 6; level++) {
        const { city } = generateCity(level, opts(seed, (c) => total(c) <= 60));
        expect(city.blocks).toHaveLength(city.heights.length);
        city.heights.forEach((h, c) => expect(city.blocks[c]).toHaveLength(h));
      }
    }
  });

  it('campaign heights and rng are pinned', () => {
    const isClearable = (c: City) => total(c) <= 60;
    const out: { heights: number[]; rngState: number }[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      for (let level = 1; level <= 6; level++) {
        const { city, rngState } = generateCity(level, opts(seed, isClearable));
        out.push({ heights: city.heights, rngState });
      }
    }
    expect(out).toMatchSnapshot();
  });

  it('derive the looks seed purely from rng state and level', () => {
    expect(looksSeed(1, 1)).not.toBe(looksSeed(1, 2));
    expect(looksSeed(1, 1)).toBe(looksSeed(1, 1));
  });

  it('use every new family and plain columns across seeds', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const { city } = generateCity(3, opts(seed, (c) => total(c) <= 60));
      for (const col of city.blocks) {
        const family = familyOf(col);
        if (family) seen.add(family);
      }
    }
    for (const family of FAMILIES.filter((f) => !f.startsWith('plain-'))) expect(seen).toContain(family);
    expect([...seen].some((f) => f.startsWith('plain-'))).toBe(true);
  });

  it('keeps plain columns as plain-1 when there is one building type', () => {
    let plain = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const { city } = generateCity(3, { rngState: seed, buildingTypes: 1, isClearable: anything });
      for (const col of city.blocks) {
        const family = familyOf(col);
        if (family?.startsWith('plain-')) {
          plain++;
          expect(family).toBe('plain-1');
        }
      }
    }
    expect(plain).toBeGreaterThan(0);
  });

  it('are the same for the same seed', () => {
    expect(generateCity(4, opts(7))).toEqual(generateCity(4, opts(7)));
    expect(generateCity(4, opts(7)).city).not.toEqual(generateCity(4, opts(8)).city);
  });

  it('dress a column from a stamp column at its own height, keeping a special bottom piece', () => {
    const gate = stampById('fortress')!.columns[2]!;
    const [g, w, b] = [blockIndex('fortress.gate'), blockIndex('fortress.wall'), blockIndex('fortress.battlement')];
    expect(dressColumn(gate, 3)).toEqual([g, w, b]);
    expect(dressColumn(gate, 1)).toEqual([b]);
    expect(dressColumn(gate, 5)).toEqual([g, w, w, w, b]);
    expect(dressColumn(stampById('clock-tower')!.columns[0]!, 6)).toEqual(autoFill('tower', 6));
  });

  it('dress some runs as landmarks', () => {
    // Greedy, left to right: stamps whose columns' families match consecutive columns.
    const dressedRuns = (city: City): number => {
      const fams = city.blocks.map(familyOf);
      let n = 0;
      for (let c = 0; c < fams.length; ) {
        const hit = [...STAMPS]
          .sort((a, b) => b.columns.length - a.columns.length)
          .find((s) => s.columns.every((col, i) => fams[c + i] === BLOCKS[col[0]!]!.family));
        if (hit && hit.columns.length > 1) {
          n++;
          c += hit.columns.length;
        } else c++;
      }
      return n;
    };
    let gates = 0;
    let withStamp = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { city } = generateCity(4, opts(seed));
      if (city.blocks.some((col) => col[0] === blockIndex('fortress.gate'))) gates++;
      // Family sequences can match by chance (a copied family), so only gates are bounded exactly.
      expect(city.blocks.filter((col) => col[0] === blockIndex('fortress.gate')).length).toBeLessThanOrEqual(2);
      if (dressedRuns(city) > 0) withStamp++;
    }
    expect(gates).toBeGreaterThan(0);
    expect(withStamp).toBeGreaterThan(0);
  });

  it('never dresses a multi-column stamp when no two buildings are adjacent', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const only1 = (c: City) => c.heights.filter((h) => h > 0).length <= 1;
      const { city } = generateCity(4, opts(seed, only1));
      expect(city.heights.filter((h) => h > 0).length).toBeLessThanOrEqual(1);
      expect(city.blocks.some((col) => col[0] === blockIndex('fortress.gate'))).toBe(false);
    }
  });
});
