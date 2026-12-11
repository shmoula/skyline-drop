import { describe, expect, it } from 'vitest';
import { BLOCKS, FAMILIES } from '../../src/game/blocks';
import { blockLabel, familyBlocks, familyName, visibleTools } from '../../src/shell/editorBar';

describe('editor bar helpers', () => {
  it('shows the family swatches in draw and paint, the blocks in paint, the stamps in stamp', () => {
    expect(visibleTools('draw')).toEqual({ families: true, blocks: false, stamps: false });
    expect(visibleTools('paint')).toEqual({ families: true, blocks: true, stamps: false });
    expect(visibleTools('stamp')).toEqual({ families: false, blocks: false, stamps: true });
  });

  it("lists a family's blocks in catalogue order", () => {
    expect(familyBlocks('tower').map((i) => BLOCKS[i]!.id)).toEqual([
      'tower.plinth',
      'tower.wall',
      'tower.clock',
      'tower.belfry',
      'tower.spire-base',
      'tower.spire',
    ]);
    expect(familyBlocks('plain-2').map((i) => BLOCKS[i]!.id)).toEqual(['plain-2.wall', 'plain-2.cap']);
    expect(FAMILIES.flatMap(familyBlocks)).toHaveLength(BLOCKS.length);
  });

  it('names plain families by style number and the rest in words', () => {
    expect(familyName('plain-3')).toBe('Style 3');
    expect(familyName('datacenter')).toBe('Data center');
    expect(familyName('kremlin')).toBe('Kremlin');
    expect(familyName('spasskaya')).toBe('Spasskaya');
    expect(familyName('basil')).toBe("St Basil's");
  });

  it('gives every family a capitalised name, never its raw id', () => {
    for (const f of FAMILIES) {
      const name = familyName(f);
      expect(name, f).not.toBe(f);
      expect(name[0], f).toBe(name[0]!.toUpperCase());
    }
  });

  it('labels palette blocks with family and block name', () => {
    expect(blockLabel('tower.spire-base')).toBe('Tower spire base');
    expect(blockLabel('plain-2.wall')).toBe('Style 2 wall');
    expect(blockLabel('basil.dome')).toBe("St Basil's dome");
    for (const b of BLOCKS) expect(blockLabel(b.id)).not.toMatch(/[.-]/);
  });
});
