import { describe, expect, it } from 'vitest';
import type { BlockDef } from '../../src/game/blocks';
import { resolveBlockImages } from '../../src/skin/blocks';
import type { SkinManifest } from '../../src/skin/types';
import { MANIFEST } from './fixtures';

const b = (id: string, role: BlockDef['role']): BlockDef => ({ id, family: id.split('.')[0]!, role });
const CAT: BlockDef[] = [
  b('plain-1.wall', 'wall'), b('plain-1.cap', 'cap'),
  b('plain-2.wall', 'wall'), b('plain-2.cap', 'cap'),
  b('plain-3.wall', 'wall'), b('plain-3.cap', 'cap'),
  b('tower.wall', 'wall'), b('tower.clock', 'feature'),
];
const i = (n: number) => ({ width: 16, height: 8, n });
const loaded = (): Record<string, { width: number; height: number; n: number }> => {
  const l: Record<string, ReturnType<typeof i>> = {};
  let n = 0;
  for (let k = 1; k <= 3; k++) {
    l[`building-${k}-floor.png`] = i(n++);
    l[`building-${k}-roof.png`] = i(n++);
  }
  l['block-tower-wall.png'] = i(100);
  l['block-tower-clock.png'] = i(101);
  return l;
};
const man = (blocks?: string[], buildingTypes = 3): SkinManifest => ({ ...MANIFEST, buildingTypes, blocks });

describe('resolveBlockImages', () => {
  it('maps plain blocks to building floor and roof files', () => {
    const l = loaded();
    const r = resolveBlockImages(man(), l, CAT);
    expect(r).toHaveLength(CAT.length);
    for (let n = 1; n <= 3; n++) {
      expect(r[(n - 1) * 2]).toBe(l[`building-${n}-floor.png`]);
      expect(r[(n - 1) * 2 + 1]).toBe(l[`building-${n}-roof.png`]);
    }
  });
  it('uses building 1 for plain-n beyond buildingTypes', () => {
    const l = loaded();
    const r = resolveBlockImages(man([], 1), l, CAT);
    expect(r[5]).toBe(l['building-1-roof.png']);
    expect(r[4]).toBe(l['building-1-floor.png']);
  });
  it('uses a listed block own image', () => {
    const l = loaded();
    expect(resolveBlockImages(man(['tower.wall', 'tower.clock']), l, CAT)[7]).toBe(l['block-tower-clock.png']);
  });
  it('falls back to the family wall when listed', () => {
    const l = loaded();
    expect(resolveBlockImages(man(['tower.wall']), l, CAT)[7]).toBe(l['block-tower-wall.png']);
  });
  it('falls back to building-1 floor when nothing is listed', () => {
    const l = loaded();
    const r = resolveBlockImages(man(), l, CAT);
    expect(r[6]).toBe(l['building-1-floor.png']);
    expect(r[7]).toBe(l['building-1-floor.png']);
  });
});
