import { describe, expect, it } from 'vitest';
import {
  BLOCKS,
  MAX_BLOCKS,
  autoFill,
  blockFile,
  blockIndex,
  FAMILIES,
  RECIPES,
  legacyType,
  plainFamily,
} from '../../src/game/blocks';

/** The whole catalogue in order. Indices are share-code values, so this list may only grow at the end. */
const CATALOGUE: ReadonlyArray<readonly [string, string]> = [
  ['plain-1.wall', 'wall'], ['plain-1.cap', 'cap'], ['plain-2.wall', 'wall'], ['plain-2.cap', 'cap'],
  ['plain-3.wall', 'wall'], ['plain-3.cap', 'cap'],
  ['tower.plinth', 'plinth'], ['tower.wall', 'wall'], ['tower.clock', 'feature'],
  ['tower.belfry', 'feature'], ['tower.spire-base', 'feature'], ['tower.spire', 'cap'],
  ['cathedral.plinth', 'plinth'], ['cathedral.wall', 'wall'], ['cathedral.drum', 'feature'],
  ['cathedral.dome-base', 'feature'], ['cathedral.dome', 'cap'],
  ['refinery.plinth', 'plinth'], ['refinery.wall', 'wall'], ['refinery.tank', 'feature'],
  ['refinery.stack', 'feature'], ['refinery.flare', 'cap'],
  ['plant.plinth', 'plinth'], ['plant.wall', 'wall'], ['plant.tank', 'feature'],
  ['plant.chimney', 'feature'], ['plant.smoke', 'cap'],
  ['datacenter.plinth', 'plinth'], ['datacenter.wall', 'wall'], ['datacenter.vents', 'feature'],
  ['datacenter.dish', 'cap'],
  ['fortress.base', 'plinth'], ['fortress.gate', 'plinth'], ['fortress.wall', 'wall'],
  ['fortress.battlement', 'cap'],
  ['kremlin.gate', 'plinth'], ['kremlin.wall', 'wall'], ['kremlin.merlons', 'cap'],
  ['spasskaya.wall', 'wall'], ['spasskaya.clock', 'feature'], ['spasskaya.tent', 'feature'],
  ['spasskaya.star', 'cap'],
  ['basil.plinth', 'plinth'], ['basil.wall', 'wall'], ['basil.drum', 'feature'],
  ['basil.tent', 'feature'], ['basil.dome', 'cap'],
];

describe('block catalogue', () => {
  it('lists every block in append-only order with its role, frozen and within MAX_BLOCKS', () => {
    expect(BLOCKS.map((b) => [b.id, b.role])).toEqual(CATALOGUE);
    expect(BLOCKS.length).toBeLessThanOrEqual(MAX_BLOCKS);
    expect(Object.isFrozen(BLOCKS)).toBe(true);
    expect(Object.isFrozen(BLOCKS[0])).toBe(true);
  });

  it('has well-formed ids whose family matches', () => {
    for (const b of BLOCKS) {
      expect(b.id).toMatch(/^[a-z0-9-]+\.[a-z0-9-]+$/);
      expect(b.family).toBe(b.id.split('.')[0]);
    }
  });

  it('gives every family exactly one wall and one cap', () => {
    for (const f of FAMILIES) {
      const own = BLOCKS.filter((b) => b.family === f);
      expect(own.filter((b) => b.role === 'wall'), f).toHaveLength(1);
      expect(own.filter((b) => b.role === 'cap'), f).toHaveLength(1);
    }
  });

  it('looks up indices and image files', () => {
    expect(blockIndex('plain-2.cap')).toBe(3);
    expect(blockIndex('nope.nothing')).toBe(-1);
    expect(blockFile('plain-1.wall')).toBe('block-plain-1-wall.png');
    expect(blockFile('tower.spire-base')).toBe('block-tower-spire-base.png');
  });

  it('maps legacy types to plain families', () => {
    expect(plainFamily(2)).toBe('plain-2');
    expect(plainFamily(7)).toBe('plain-1');
    expect(plainFamily(0)).toBe('plain-1');
  });
});

describe('autoFill', () => {
  it('throws on an unknown family', () => {
    expect(() => autoFill('nope', 2)).toThrow();
  });
});

describe('legacyType', () => {
  it('rejects everything but an auto-filled plain column', () => {
    expect(legacyType([])).toBeNull();
    expect(legacyType([0, 0, 3])).toBeNull();
    expect(legacyType([0, 1, 0])).toBeNull();
    expect(legacyType([0, 0])).toBeNull();
  });
});

describe('fill recipes', () => {
  const ids = (family: string, h: number) => autoFill(family, h).map((i) => BLOCKS[i]!.id);

  it('lists the families in catalogue order', () => {
    expect(FAMILIES).toEqual([
      'plain-1', 'plain-2', 'plain-3', 'tower', 'cathedral', 'refinery', 'plant', 'datacenter', 'fortress',
      'kremlin', 'spasskaya', 'basil',
    ]);
  });

  it('only uses ids of its own family, and crowns end with the cap', () => {
    expect(Object.keys(RECIPES).sort()).toEqual([...FAMILIES].sort());
    for (const f of FAMILIES) {
      const r = RECIPES[f]!;
      for (const id of [...r.base, ...r.band, ...r.crown]) {
        expect(blockIndex(id)).toBeGreaterThanOrEqual(0);
        expect(BLOCKS[blockIndex(id)]!.family).toBe(f);
      }
      const cap = BLOCKS.find((b) => b.family === f && b.role === 'cap')!;
      expect(r.crown[r.crown.length - 1]).toBe(cap.id);
    }
  });

  it('keeps plain families as walls plus a cap, recognised as their legacy type', () => {
    for (let n = 1; n <= 3; n++) {
      const wall = blockIndex(`plain-${n}.wall`);
      const cap = blockIndex(`plain-${n}.cap`);
      for (let h = 0; h <= 14; h++) {
        const expected = h === 0 ? [] : [...Array(h - 1).fill(wall), cap];
        expect(autoFill(`plain-${n}`, h)).toEqual(expected);
        if (h >= 1) expect(legacyType(autoFill(`plain-${n}`, h))).toBe(n);
      }
    }
  });

  it('fills the tower from its recipe', () => {
    expect(ids('tower', 0)).toEqual([]);
    expect(ids('tower', 1)).toEqual(['tower.spire']);
    expect(ids('tower', 2)).toEqual(['tower.spire-base', 'tower.spire']);
    expect(ids('tower', 3)).toEqual(['tower.plinth', 'tower.spire-base', 'tower.spire']);
    expect(ids('tower', 5)).toEqual([
      'tower.plinth', 'tower.wall', 'tower.wall', 'tower.spire-base', 'tower.spire',
    ]);
    expect(ids('tower', 6)).toEqual([
      'tower.plinth', 'tower.wall', 'tower.clock', 'tower.belfry', 'tower.spire-base', 'tower.spire',
    ]);
    expect(ids('tower', 8)).toEqual([
      'tower.plinth', 'tower.wall', 'tower.wall', 'tower.wall', 'tower.clock', 'tower.belfry',
      'tower.spire-base', 'tower.spire',
    ]);
  });

  it('fills other families', () => {
    expect(ids('fortress', 3)).toEqual(['fortress.base', 'fortress.wall', 'fortress.battlement']);
    expect(ids('datacenter', 2)).toEqual(['datacenter.plinth', 'datacenter.dish']);
  });

  it('fills exactly the requested height', () => {
    for (const f of FAMILIES) for (let h = 0; h <= 14; h++) expect(autoFill(f, h)).toHaveLength(h);
  });
});
