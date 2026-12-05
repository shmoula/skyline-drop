import { describe, expect, it } from 'vitest';
import { validateSkin } from '../../src/skin/validate';
import { goodImages, MANIFEST } from './fixtures';

describe('validateSkin', () => {
  it('accepts a complete, correctly sized skin', () => {
    expect(validateSkin(MANIFEST, goodImages())).toEqual([]);
  });
});

describe('validateSkin style limit', () => {
  it('rejects more than 3 building types', () => {
    const errors = validateSkin({ ...MANIFEST, buildingTypes: 4 }, goodImages());
    expect(errors).toContain('skin.json: "buildingTypes" must be at most 3 (plain building styles 1–3)');
  });
  it('accepts exactly 3 building types in the manifest check', () => {
    const errors = validateSkin({ ...MANIFEST, buildingTypes: 3 }, goodImages());
    expect(errors.some((e) => e.includes('"buildingTypes"'))).toBe(false);
  });
});

describe('validateSkin problems name the file', () => {
  const withImage = (file: string, image: { width: number; height: number } | undefined) => ({
    ...goodImages(),
    [file]: image,
  });
  const only = (errors: string[]) => {
    expect(errors).toHaveLength(1);
    return errors[0]!;
  };

  it('reports a missing building roof', () => {
    expect(only(validateSkin(MANIFEST, withImage('building-2-roof.png', undefined)))).toMatch(/building-2-roof\.png.*missing/);
  });

  it('reports a plane that is not 8 px tall', () => {
    const e = only(validateSkin(MANIFEST, withImage('plane.png', { width: 16, height: 9 })));
    expect(e).toContain('plane.png');
    expect(e).toContain('8 px tall');
  });

  it('reports a plane frame wider than 32 px', () => {
    expect(only(validateSkin(MANIFEST, withImage('plane.png', { width: 40, height: 8 })))).toContain('plane.png');
  });

  it('reports a floor tile of the wrong size', () => {
    const e = only(validateSkin(MANIFEST, withImage('building-1-floor.png', { width: 16, height: 16 })));
    expect(e).toContain('building-1-floor.png');
    expect(e).toContain('16×8');
  });

  it('reports a font sheet of the wrong size', () => {
    expect(only(validateSkin(MANIFEST, withImage('font.png', { width: 128, height: 40 })))).toContain('font.png');
  });

  it('reports a bomb bigger than 16×8', () => {
    expect(only(validateSkin(MANIFEST, withImage('bomb.png', { width: 8, height: 12 })))).toContain('bomb.png');
  });

  it('reports an explosion strip that does not split into frames', () => {
    expect(only(validateSkin(MANIFEST, withImage('explosion.png', { width: 30, height: 16 })))).toContain('explosion.png');
  });

  it('accepts flames at 32×8 and rubble at 16×8', () => {
    const images = { ...goodImages(), 'flames.png': { width: 32, height: 8 }, 'rubble.png': { width: 16, height: 8 } };
    expect(validateSkin(MANIFEST, images)).toEqual([]);
  });

  it('reports flames and rubble of the wrong size', () => {
    expect(only(validateSkin(MANIFEST, withImage('flames.png', { width: 16, height: 8 })))).toBe('flames.png: must be 32×8 px, is 16×8');
    expect(only(validateSkin(MANIFEST, withImage('rubble.png', { width: 16, height: 16 })))).toBe('rubble.png: must be 16×8 px, is 16×16');
  });

  it('reports a background that is not 320×200', () => {
    expect(only(validateSkin(MANIFEST, withImage('background.png', { width: 320, height: 240 })))).toContain('background.png');
  });

  it('reports a broken manifest against skin.json', () => {
    const { buildingTypes: _drop, ...rest } = MANIFEST;
    const errors = validateSkin(rest, goodImages());
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toContain('skin.json');
    expect(validateSkin(null, goodImages())[0]).toContain('skin.json');
  });
});

describe('validateSkin blocks', () => {
  const withBlocks = (blocks: unknown) => ({ ...MANIFEST, blocks }) as unknown;
  it('still validates clean with no blocks key', () => {
    expect(validateSkin(MANIFEST, goodImages())).toEqual([]);
  });
  it('rejects plain blocks', () => {
    expect(validateSkin(withBlocks(['plain-1.wall']), goodImages())).toEqual([
      'skin.json: "blocks" may not list plain blocks (they come from building-<n> files)',
    ]);
  });
  it('rejects unknown blocks', () => {
    expect(validateSkin(withBlocks(['nope.nothing']), goodImages())).toEqual(['skin.json: "blocks" has unknown block "nope.nothing"']);
  });
  it('rejects duplicates', () => {
    expect(validateSkin(withBlocks(['nope.nothing', 'nope.nothing']), goodImages())).toContain('skin.json: "blocks" lists "nope.nothing" twice');
  });
  it('rejects a non-array', () => {
    expect(validateSkin(withBlocks('plain-1.wall'), goodImages())).toEqual(['skin.json: "blocks" must be a list of block ids']);
  });
  it('rejects a block image that is not 16×8', () => {
    const images = { ...goodImages(), 'block-tower-clock.png': { width: 8, height: 8 } };
    expect(validateSkin({ ...MANIFEST, blocks: ['tower.clock'] }, images)).toEqual(['block-tower-clock.png: must be 16×8 px, is 8×8']);
  });
});

describe('validateSkin unlisted blocks', () => {
  it('flags a block image that skin.json "blocks" does not list', () => {
    const images = { ...goodImages(), 'block-tower-wall.png': { width: 16, height: 8 } };
    expect(validateSkin(MANIFEST, images)).toEqual(['block-tower-wall.png: not listed in skin.json "blocks"']);
  });
  it('accepts a listed block image', () => {
    const images = { ...goodImages(), 'block-tower-wall.png': { width: 16, height: 8 } };
    expect(validateSkin({ ...MANIFEST, blocks: ['tower.wall'] }, images)).toEqual([]);
  });
});
