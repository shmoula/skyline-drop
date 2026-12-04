import { describe, expect, it } from 'vitest';
import {
  BLOCKS,
  MAX_BLOCKS,
  autoFill,
  blockFile,
  blockIndex,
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
