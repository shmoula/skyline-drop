import { describe, expect, it } from 'vitest';
import { edgeStrips, fitSafe, fitViewport } from '../../src/shell/viewport';

describe('fitViewport', () => {
  it('uses an exact integer scale when it fills the window', () => {
    expect(fitViewport(1280, 800)).toEqual({ scale: 4, x: 0, y: 0, width: 1280, height: 800 });
  });

  it('uses the largest integer scale and letterboxes the rest', () => {
    expect(fitViewport(1000, 800)).toEqual({ scale: 3, x: 20, y: 100, width: 960, height: 600 });
  });
});

describe('fitViewport on small and portrait screens', () => {
  it('fills the width of a portrait phone with a fractional scale', () => {
    const v = fitViewport(375, 812);
    expect(v.scale).toBeCloseTo(1.171875, 6);
    expect(v.width).toBeCloseTo(375, 6);
    expect(v.height).toBeCloseTo(234.375, 6);
    expect(v.x).toBeCloseTo(0, 6);
    expect(v.y).toBeCloseTo(288.8125, 6);
  });

  it('shrinks below 1x in a tiny window', () => {
    expect(fitViewport(200, 100).scale).toBeCloseTo(0.5, 6);
  });

  it('never returns zero or NaN for an empty window', () => {
    const v = fitViewport(0, 0);
    expect(v.scale).toBeGreaterThan(0);
    for (const n of Object.values(v)) expect(Number.isNaN(n)).toBe(false);
  });
});

describe('fitSafe', () => {
  it('matches fitViewport when there are no insets and no bar', () => {
    expect(fitSafe({ left: 0, top: 0, right: 1000, bottom: 800 }, 800, 0)).toEqual(fitViewport(1000, 800));
  });

  it('fits inside the insets and offsets by them', () => {
    // iPhone landscape: 844×390 with 47px notch sides and a 21px home indicator.
    const v = fitSafe({ left: 47, top: 0, right: 797, bottom: 369 }, 390, 0);
    expect(v.scale).toBeCloseTo(369 / 200, 6);
    expect(v.y).toBeCloseTo(0, 6);
    expect(v.x).toBeCloseTo(47 + (750 - 320 * (369 / 200)) / 2, 6);
  });

  it('takes the bar off the bottom without counting the bottom inset twice', () => {
    // Portrait editor: safe bottom 778 of 812, bar 120 tall (its padding already covers the inset).
    const v = fitSafe({ left: 0, top: 47, right: 375, bottom: 778 }, 812, 120);
    expect(v.y + v.height).toBeLessThanOrEqual(812 - 120 + 1e-6);
    expect(v.y).toBeGreaterThanOrEqual(47);
  });
});

describe('edgeStrips', () => {
  it('returns nothing when the picture fills the window', () => {
    expect(edgeStrips(fitViewport(1280, 800), 1280, 800)).toEqual([]);
  });

  it('stretches the outer columns into side bars', () => {
    const vp = { scale: 2, x: 100, y: 0, width: 640, height: 400 };
    expect(edgeStrips(vp, 840, 400)).toEqual([
      { sx: 0, sy: 0, sw: 1, sh: 200, dx: 0, dy: 0, dw: 100, dh: 400 },
      { sx: 319, sy: 0, sw: 1, sh: 200, dx: 740, dy: 0, dw: 100, dh: 400 },
    ]);
  });

  it('stretches the outer rows across the full width into top and bottom bars', () => {
    const vp = { scale: 1, x: 0, y: 50, width: 320, height: 200 };
    expect(edgeStrips(vp, 320, 300)).toEqual([
      { sx: 0, sy: 0, sw: 320, sh: 1, dx: 0, dy: 0, dw: 320, dh: 50 },
      { sx: 0, sy: 199, sw: 320, sh: 1, dx: 0, dy: 250, dw: 320, dh: 50 },
    ]);
  });
});
