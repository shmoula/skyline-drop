import { describe, expect, it } from 'vitest';
import { autoFill, blockIndex, BLOCKS, FAMILIES } from '../../src/game/blocks';
import { chooseLooks, dressColumn, generateCity, THEMED, type City } from '../../src/game/city';
import { STAMPS, stampById } from '../../src/game/stamps';

const total = (c: City) => c.heights.reduce((a, b) => a + b, 0);
const familyOf = (col: readonly number[]) => (col.length ? BLOCKS[col[0]!]!.family : null);
const stampFirsts = new Set(STAMPS.flatMap((s) => s.columns.map((col) => col[0]!)));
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
            const col = city.blocks[c]!;
            const from = h >= 2 ? 1 : 0;
            expect(col.slice(from)).toEqual(autoFill(family!, h).slice(from));
            if (col[0] !== autoFill(family!, h)[0]) expect(stampFirsts.has(col[0]!)).toBe(true);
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

  it('gives lowered buildings themed looks for some seeds', () => {
    let themed = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const { city } = generateCity(12, opts(seed, (c) => total(c) <= 2));
      city.heights.forEach((h, c) => {
        const family = familyOf(city.blocks[c]!);
        if (h > 0 && family && !family.startsWith('plain-')) themed++;
      });
    }
    expect(themed).toBeGreaterThan(0);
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

  it('use every themed family and plain columns across seeds', () => {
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

  it('dress some campaign runs as landmarks, including a fortress gate', () => {
    let gates = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { city } = generateCity(4, opts(seed));
      if (city.blocks.some((col) => col[0] === blockIndex('fortress.gate'))) gates++;
    }
    expect(gates).toBeGreaterThan(0);
  });

  it('place at most 2 landmarks per city, each inside one run, dressed at its own heights', () => {
    const heights = [3, 4, 5, 6, 7, 8, 0, 2, 3, 4, 5, 6, 0, 3, 4, 5, 6, 7, 8, 9];
    const types = heights.map((_, i) => (i % 3) + 1);
    const counts = new Set<number>();
    for (let seed = 1; seed <= 300; seed++) {
      const { blocks, landmarks } = chooseLooks(heights, types, seed);
      counts.add(landmarks.length);
      expect(landmarks.length).toBeLessThanOrEqual(2);
      for (const { stamp, start } of landmarks) {
        const s = stampById(stamp)!;
        s.columns.forEach((col, i) => {
          expect(heights[start + i]).toBeGreaterThan(0);
          expect(blocks[start + i]).toEqual(dressColumn(col, heights[start + i]!));
        });
      }
    }
    expect(counts).toContain(2);
  });

  it('never places a multi-column landmark when every run is a single building', () => {
    const heights = [3, 0, 4, 0, 5, 0, 2, 0, 6];
    const types = heights.map(() => 1);
    let singles = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { landmarks } = chooseLooks(heights, types, seed);
      for (const { stamp } of landmarks) {
        singles++;
        expect(stampById(stamp)!.columns).toHaveLength(1);
      }
    }
    expect(singles).toBeGreaterThan(0);
  });

  it('copies the left neighbour family about half the time (districts)', () => {
    const heights = Array.from({ length: 20 }, () => 3);
    const types = heights.map(() => 1);
    let pairs = 0;
    let same = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { blocks, landmarks } = chooseLooks(heights, types, seed);
      const inLandmark = new Set<number>();
      for (const { stamp, start } of landmarks) {
        stampById(stamp)!.columns.forEach((_, i) => inLandmark.add(start + i));
      }
      for (let c = 1; c < heights.length; c++) {
        if (inLandmark.has(c) || inLandmark.has(c - 1)) continue;
        pairs++;
        if (familyOf(blocks[c]!) === familyOf(blocks[c - 1]!)) same++;
      }
    }
    expect(pairs).toBeGreaterThan(0);
    const share = same / pairs;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.75);
  });
});

describe('themed families', () => {
  it('keep the order that existing seeds were drawn with', () => {
    expect(THEMED.slice(0, 6)).toEqual(['tower', 'cathedral', 'refinery', 'plant', 'datacenter', 'fortress']);
  });
});

describe('a city limited to some building families', () => {
  const PLAIN = ['plain-1', 'plain-2', 'plain-3'];
  const KREMLIN = ['kremlin', 'spasskaya', 'basil'];
  const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);
  const cityOf = (seed: number, families: readonly string[]) => generateCity(6, { ...opts(seed), families }).city;
  const familiesIn = (families: readonly string[]) =>
    new Set(SEEDS.flatMap((seed) => cityOf(seed, families).blocks.flat().map((b) => BLOCKS[b]!.family)));
  /** Landmark ids placed on one unbroken 20-column run, which every landmark fits. */
  const landmarksIn = (families: readonly string[]) =>
    new Set(SEEDS.flatMap((seed) => chooseLooks(Array(20).fill(6), Array(20).fill(1), seed, families).landmarks.map((l) => l.stamp)));

  it('has only plain buildings and no landmarks when only plain ones are allowed', () => {
    expect([...familiesIn(PLAIN)].sort()).toEqual(PLAIN);
    expect(landmarksIn(PLAIN).size).toBe(0);
  });

  it('has only the listed families, with their landmark, and leaves no column without a building', () => {
    expect([...familiesIn(KREMLIN)].sort()).toEqual([...KREMLIN].sort());
    expect([...landmarksIn(KREMLIN)]).toEqual(['kremlin']);
    for (const seed of SEEDS) {
      const city = cityOf(seed, KREMLIN);
      city.heights.forEach((h, c) => expect(city.blocks[c]).toHaveLength(h));
    }
  });

  it('leaves out a landmark that needs a family it does not have', () => {
    expect(landmarksIn(['kremlin']).size).toBe(0);
  });

  it('is just as tall and dense whatever its families', () => {
    for (const seed of SEEDS) {
      const { heights } = cityOf(seed, FAMILIES);
      expect(cityOf(seed, PLAIN).heights).toEqual(heights);
      expect(cityOf(seed, KREMLIN).heights).toEqual(heights);
    }
  });
});
