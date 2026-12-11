import { describe, expect, it } from 'vitest';
import { advanceClock, frameElapsed } from '../../src/shell/clock';

describe('advanceClock', () => {
  it('runs whole fixed steps and carries the remainder', () => {
    const r = advanceClock(0, 40);
    expect(r.steps).toBe(2);
    expect(r.accMs).toBeCloseTo(6.667, 3);
  });

  it('adds the carried remainder to the next frame', () => {
    expect(advanceClock(10, 10).steps).toBe(1);
  });
});

describe('advanceClock after a long pause', () => {
  it('clamps elapsed time to 250 ms', () => {
    expect(advanceClock(0, 600_000).steps).toBe(15);
  });

  it('ignores negative elapsed time', () => {
    expect(advanceClock(0, -50)).toEqual({ steps: 0, accMs: 0 });
  });
});

describe('frameElapsed', () => {
  it('is zero on the first frame', () => {
    expect(frameElapsed(null, 100, false)).toBe(0);
  });

  it('is the time since the last frame while running', () => {
    expect(frameElapsed(100, 116, false)).toBe(16);
  });

  it('is zero while paused, so resuming never counts the paused time', () => {
    expect(frameElapsed(100, 5000, true)).toBe(0);
  });
});
