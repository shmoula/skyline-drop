import { describe, expect, it } from 'vitest';
import { STAMPS, stampById } from '../../src/game/stamps';
import { BLOCKS, blockIndex } from '../../src/game/blocks';
import { MAX_FLOORS } from '../../src/game/grid';

describe('stamps', () => {
  it('lists ids, names and widths in table order', () => {
    expect(STAMPS.map((s) => [s.id, s.name, s.columns.length])).toEqual([
      ['clock-tower', 'Clock tower', 1],
      ['cathedral', 'Cathedral', 3],
      ['refinery', 'Refinery', 3],
      ['plant', 'Power plant', 2],
      ['datacenter', 'Data center', 3],
      ['fortress', 'Fortress', 5],
      ['kremlin', 'Kremlin', 7],
    ]);
  });

  it('keeps every column within 1..MAX_FLOORS of valid block indices', () => {
    for (const s of STAMPS) {
      for (const col of s.columns) {
        expect(col.length).toBeGreaterThanOrEqual(1);
        expect(col.length).toBeLessThanOrEqual(MAX_FLOORS);
        for (const i of col) {
          expect(Number.isInteger(i)).toBe(true);
          expect(i).toBeGreaterThanOrEqual(0);
          expect(i).toBeLessThan(BLOCKS.length);
        }
      }
    }
  });

  it('builds the clock tower from the table ids', () => {
    const ids = ['tower.plinth', 'tower.wall', 'tower.wall', 'tower.wall', 'tower.clock', 'tower.belfry', 'tower.spire-base', 'tower.spire'];
    expect(stampById('clock-tower')!.columns).toEqual([ids.map(blockIndex)]);
  });

  it('mirrors symmetric stamps and finds by id', () => {
    const c = stampById('cathedral')!.columns;
    expect(c[0]).toEqual(c[2]);
    const f = stampById('fortress')!.columns;
    expect(f[0]).toEqual(f[4]);
    expect(f[1]).toEqual(f[0]);
    expect(f[2]![0]).toBe(blockIndex('fortress.gate'));
    expect(stampById('nope')).toBeUndefined();
  });

  it('puts St. Basil\'s beside the Kremlin wall and its Spasskaya tower', () => {
    const k = stampById('kremlin')!.columns;
    expect(k[0]).toEqual(k[2]);
    expect(k[1]!.at(-1)).toBe(blockIndex('basil.dome'));
    expect(k[1]!.length).toBeGreaterThan(k[0]!.length);
    expect(k[3]).toEqual(k[5]);
    expect(k[4]![0]).toBe(blockIndex('kremlin.gate'));
    expect(k[4]!.at(-1)).toBe(blockIndex('spasskaya.star'));
  });
});
