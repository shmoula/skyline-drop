import { describe, expect, it } from 'vitest';
import { backgroundRgb, composeSheet } from '../../scripts/skin-sheet';
import type { RgbaImage } from '../../scripts/skin-pixels';
import type { BlockDef } from '../../src/game/blocks';
import type { Skin } from '../../src/skin/types';

const solid = (w: number, h: number, [r, g, b]: [number, number, number]): RgbaImage => {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([r, g, b, 255], i * 4);
  return { width: w, height: h, data };
};
const px = (img: RgbaImage, x: number, y: number) => [...img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)];

const catalogue: BlockDef[] = [
  { id: 'a.wall', family: 'a', role: 'wall' },
  { id: 'a.cap', family: 'a', role: 'cap' },
  { id: 'b.wall', family: 'b', role: 'wall' },
];
const skin = {
  manifest: { colours: { background: '#0A141E' }, explosionFrames: 1 },
  blocks: [solid(1, 1, [255, 0, 0]), solid(1, 1, [0, 255, 0]), solid(1, 1, [0, 0, 255])],
  flames: null,
  rubble: null,
  explosion: null,
} as unknown as Skin<RgbaImage>;

describe('composeSheet', () => {
  const sheet = composeSheet(skin, catalogue, 2);
  it('sizes: widest row 2 tiles + 1 gap, 2 family rows, 2 px gaps, scaled', () => {
    // width (1+2+1)*2 = 8; two rows of 1 px + 2 px gap = 4 -> 8
    expect(sheet.width).toBe(8);
    expect(sheet.height).toBe(8);
  });
  it('draws the first tile in its colour and the gap in the background', () => {
    expect(px(sheet, 0, 0)).toEqual([255, 0, 0, 255]);
    expect(px(sheet, 1, 1)).toEqual([255, 0, 0, 255]);
    expect(px(sheet, 2, 0)).toEqual([10, 20, 30, 255]); // gap
    expect(px(sheet, 6, 0)).toEqual([0, 255, 0, 255]); // second tile
  });
  it('second family on its own row', () => {
    expect(px(sheet, 0, 6)).toEqual([0, 0, 255, 255]);
  });
});

describe('composeSheet last row', () => {
  const flames: RgbaImage = { width: 4, height: 2, data: new Uint8Array(4 * 2 * 4) };
  for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) flames.data.set(x < 2 ? [1, 1, 1, 255] : [2, 2, 2, 255], (y * 4 + x) * 4);
  const full = {
    manifest: { colours: { background: '#000000' }, explosionFrames: 2 },
    blocks: [solid(2, 2, [255, 0, 0]), solid(2, 2, [0, 255, 0]), solid(2, 2, [0, 0, 255])],
    flames,
    rubble: { width: 2, height: 2, data: new Uint8Array([0, 0, 0, 0, 9, 9, 9, 255, 0, 0, 0, 0, 0, 0, 0, 0]) },
    explosion: solid(4, 5, [7, 7, 7]),
  } as unknown as Skin<RgbaImage>;
  const sheet = composeSheet(full, catalogue, 1);
  // rows: [A A] [B] [flame0 flame1 rubble expl0]; widths 2+2+2=6 / 2+2+2+2+2+2+2=14
  it('is as tall as the 5 px explosion', () => {
    expect(sheet.width).toBe(14);
    expect(sheet.height).toBe(2 + 2 + 2 + 2 + 5);
  });
  it('draws flames frames, rubble over the first tile, then explosion frame 0', () => {
    const y = 8;
    expect(px(sheet, 0, y)).toEqual([1, 1, 1, 255]);
    expect(px(sheet, 4, y)).toEqual([2, 2, 2, 255]);
    expect(px(sheet, 8, y)).toEqual([255, 0, 0, 255]); // tile shows through the bite
    expect(px(sheet, 9, y)).toEqual([9, 9, 9, 255]); // rubble pixel
    expect(px(sheet, 12, y)).toEqual([7, 7, 7, 255]);
  });
});

describe('backgroundRgb', () => {
  it('reads #RRGGBB and expands #RGB', () => {
    expect(backgroundRgb('#0A141E')).toEqual([10, 20, 30]);
    expect(backgroundRgb('#fff')).toEqual([255, 255, 255]);
  });
  it('rejects other formats instead of drawing a wrong colour', () => {
    expect(() => backgroundRgb('white')).toThrow('must be #RGB or #RRGGBB');
  });
});
