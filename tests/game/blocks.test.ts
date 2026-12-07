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

describe('block catalogue', () => {
  it('lists the PR 1 blocks in append-only order, frozen', () => {
    expect(BLOCKS.slice(0, 6).map((b) => b.id)).toEqual([
      'plain-1.wall', 'plain-1.cap', 'plain-2.wall', 'plain-2.cap', 'plain-3.wall', 'plain-3.cap',
    ]);
    expect(Object.isFrozen(BLOCKS)).toBe(true);
    expect(Object.isFrozen(BLOCKS[0])).toBe(true);
    expect(BLOCKS.length).toBeLessThanOrEqual(MAX_BLOCKS);
  });

  it('has well-formed, unique ids whose family matches', () => {
    const ids = BLOCKS.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const b of BLOCKS) {
      expect(b.id).toMatch(/^[a-z0-9-]+\.[a-z0-9-]+$/);
      expect(b.family).toBe(b.id.split('.')[0]);
    }
  });

  it('looks up indices and image files', () => {
    expect(blockIndex('plain-2.cap')).toBe(3);
    expect(blockIndex('nope.nothing')).toBe(-1);
    expect(blockFile('plain-1.wall')).toBe('block-plain-1-wall.png');
  });

  it('maps legacy types to plain families', () => {
    expect(plainFamily(2)).toBe('plain-2');
    expect(plainFamily(7)).toBe('plain-1');
    expect(plainFamily(0)).toBe('plain-1');
  });
});

describe('autoFill', () => {
  it('fills walls then a cap', () => {
    expect(autoFill('plain-2', 0)).toEqual([]);
    expect(autoFill('plain-2', 1)).toEqual([3]);
    expect(autoFill('plain-2', 4)).toEqual([2, 2, 2, 3]);
  });

  it('throws on an unknown family', () => {
    expect(() => autoFill('nope', 2)).toThrow();
  });
});

describe('legacyType', () => {
  it('recognises plain columns', () => {
    expect(legacyType([2, 2, 3])).toBe(2);
    expect(legacyType([3])).toBe(2);
  });

  it('rejects everything else', () => {
    expect(legacyType([])).toBeNull();
    expect(legacyType([0, 0, 3])).toBeNull();
    expect(legacyType([0, 1, 0])).toBeNull();
    expect(legacyType([0, 0])).toBeNull();
  });
});

const NEW_BLOCKS: ReadonlyArray<readonly [string, string]> = [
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

describe('block catalogue: new families', () => {
  it('appends 41 blocks in table order with the right roles', () => {
    expect(BLOCKS.length).toBe(47);
    expect(BLOCKS.length).toBeLessThanOrEqual(MAX_BLOCKS);
    expect(BLOCKS.slice(6).map((b) => b.id)).toEqual(NEW_BLOCKS.map(([id]) => id));
    for (const [id, role] of NEW_BLOCKS) expect(BLOCKS[blockIndex(id)]!.role).toBe(role);
  });

  it('gives each new family exactly one wall and one cap', () => {
    for (const f of ['tower', 'cathedral', 'refinery', 'plant', 'datacenter', 'fortress', 'kremlin', 'spasskaya', 'basil']) {
      const own = BLOCKS.filter((b) => b.family === f);
      expect(own.filter((b) => b.role === 'wall')).toHaveLength(1);
      expect(own.filter((b) => b.role === 'cap')).toHaveLength(1);
    }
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

  it('keeps plain families as walls plus a cap', () => {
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

  it('never exceeds the requested height', () => {
    for (const f of FAMILIES) for (let h = 0; h <= 14; h++) expect(autoFill(f, h)).toHaveLength(h);
  });
});
