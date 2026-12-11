import { describe, expect, it } from 'vitest';
import { BEST_KEY, cityBestKey, readBest, writeBest } from '../../src/shell/bestScore';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const holding = (value: string | null) => ({ getItem: () => value });
const throwing = {
  getItem: (): string | null => {
    throw new Error('SecurityError');
  },
  setItem: (): void => {
    throw new Error('QuotaExceeded');
  },
};

describe('best score storage', () => {
  it('round-trips a best under its key, keeping keys apart', () => {
    const s = memory();
    writeBest(s, BEST_KEY, 7);
    writeBest(s, cityBestKey('2Babc'), 42);
    expect(readBest(s, BEST_KEY)).toBe(7);
    expect(readBest(s, cityBestKey('2Babc'))).toBe(42);
    expect(readBest(s, cityBestKey('other'))).toBe(0);
  });

  it('keeps the storage keys of earlier versions', () => {
    expect(BEST_KEY).toBe('skylinedrop.best');
    expect(cityBestKey('1Bxy')).toBe('skylinedrop.city.1Bxy');
  });

  it('reads 0 for missing, garbage, negative or fractional values', () => {
    expect(readBest(null, BEST_KEY)).toBe(0);
    for (const v of [null, 'abc', '-5', '2.5']) expect(readBest(holding(v), BEST_KEY), String(v)).toBe(0);
  });

  it('swallows storage errors', () => {
    expect(readBest(throwing, BEST_KEY)).toBe(0);
    expect(() => writeBest(throwing, BEST_KEY, 7)).not.toThrow();
    expect(() => writeBest(null, BEST_KEY, 7)).not.toThrow();
  });
});
