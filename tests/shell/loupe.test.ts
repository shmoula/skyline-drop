import { describe, expect, it } from 'vitest';
import { loupePlacement, loupeSource } from '../../src/shell/loupe';

describe('loupeSource', () => {
  it('clamps the square at the top-left corner', () => {
    expect(loupeSource(0, 0)).toEqual({ sx: 0, sy: 0 });
  });

  it('clamps the square at the bottom-right corner', () => {
    expect(loupeSource(19, 24)).toEqual({ sx: 272, sy: 152 });
  });

  it('centres the square on the cell', () => {
    // Cell centre (168, 100), minus half of 48.
    expect(loupeSource(10, 12)).toEqual({ sx: 144, sy: 76 });
  });
});

describe('loupePlacement', () => {
  it('sits 24 px above the finger and clamps to the left edge', () => {
    expect(loupePlacement(10, 300, 144, 375, 812)).toEqual({ left: 0, top: 132 });
  });

  it('flips below the finger when there is no room above', () => {
    expect(loupePlacement(200, 50, 144, 375, 812).top).toBe(74);
  });

  it('clamps to the right edge', () => {
    expect(loupePlacement(370, 400, 144, 375, 812).left).toBe(231);
  });
});
