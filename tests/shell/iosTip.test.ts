import { describe, expect, it } from 'vitest';
import { dismissTip, TIP_KEY, tipDismissed } from '../../src/shell/iosTip';

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  };
}

describe('iPhone tip storage', () => {
  it('is not dismissed without storage', () => {
    expect(tipDismissed(null)).toBe(false);
  });

  it('stays dismissed once dismissed', () => {
    const s = memoryStorage();
    expect(tipDismissed(s)).toBe(false);
    dismissTip(s);
    expect(tipDismissed(s)).toBe(true);
    expect(s.getItem(TIP_KEY)).not.toBeNull();
  });

  it('does not throw when storage refuses to save or read', () => {
    const s = memoryStorage();
    s.setItem = () => {
      throw new Error('quota');
    };
    s.getItem = () => {
      throw new Error('denied');
    };
    expect(() => dismissTip(s)).not.toThrow();
    expect(tipDismissed(s)).toBe(false);
  });
});
