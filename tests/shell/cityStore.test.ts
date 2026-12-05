import { describe, expect, it, vi } from 'vitest';
import { drawColumn, newEditor, recordClear, setBrush, setFamily, setMode, setName, setStamp } from '../../src/editor/editor';
import { autoFill, blockIndex } from '../../src/game/blocks';
import { loadDraft, readCityBest, saveDraft, writeCityBest } from '../../src/shell/cityStore';

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};
const throwing = {
  getItem: (): string | null => { throw new Error('SecurityError'); },
  setItem: (): void => { throw new Error('QuotaExceeded'); },
};

describe('draft storage', () => {
  it('round-trips a draft', () => {
    const s = memory();
    const e = recordClear(setName(drawColumn(newEditor(), 4, 20), 'abc'), 300);
    saveDraft(s, e);
    expect(loadDraft(s)).toEqual(e);
  });

  it('round-trips an uncleared draft', () => {
    const s = memory();
    const e = drawColumn(newEditor(), 4, 20);
    saveDraft(s, e);
    expect(loadDraft(s)).toEqual(e);
  });

  it('round-trips mode, family, brush and stamp', () => {
    const s = memory();
    const e = setStamp(setMode(setBrush(setFamily(drawColumn(newEditor(), 4, 20), 'fortress'), blockIndex('tower.clock')), 'paint'), 'plant');
    saveDraft(s, e);
    expect(loadDraft(s)).toEqual(e);
  });

  it('restores a legacy style draft as the plain family with its city', () => {
    const s = memory();
    const e = drawColumn(newEditor(), 4, 20);
    saveDraft(s, e);
    const { code } = JSON.parse(s.getItem('skylinedrop.draft') as string);
    s.setItem('skylinedrop.draft', JSON.stringify({ code, cleared: null, style: 2 }));
    const d = loadDraft(s)!;
    expect(d.family).toBe('plain-2');
    expect(d.brush).toBe(blockIndex('plain-2.wall'));
    expect(d.mode).toBe('draw');
    expect(d.city).toEqual(e.city);
  });

  it('falls back to defaults for garbage fields', () => {
    const s = memory();
    const e = drawColumn(newEditor(), 4, 20);
    saveDraft(s, e);
    const { code } = JSON.parse(s.getItem('skylinedrop.draft') as string);
    for (const bad of [
      { mode: 'fly', family: 'nope', brush: 99, stamp: 'nope' },
      { mode: 3, family: 7, brush: 'x', stamp: null },
      { mode: 'paint', family: 'tower', brush: 1.5, stamp: 'plant' },
    ]) {
      s.setItem('skylinedrop.draft', JSON.stringify({ code, cleared: null, ...bad }));
      const d = loadDraft(s)!;
      expect(d.mode).toBe(bad.mode === 'paint' ? 'paint' : 'draw');
      expect(d.family).toBe(bad.family === 'tower' ? 'tower' : 'plain-1');
      expect(d.brush).toBe(blockIndex(bad.family === 'tower' ? 'tower.wall' : 'plain-1.wall'));
      expect(d.stamp).toBe(bad.stamp === 'plant' ? 'plant' : 'clock-tower');
      expect(d.city).toEqual(e.city);
    }
  });

  it('returns null for missing or garbage data', () => {
    expect(loadDraft(null)).toBeNull();
    expect(loadDraft(memory())).toBeNull();
    const s = memory();
    s.setItem('skylinedrop.draft', 'not json');
    expect(loadDraft(s)).toBeNull();
    s.setItem('skylinedrop.draft', JSON.stringify({ code: 'zzz', cleared: null }));
    expect(loadDraft(s)).toBeNull();
  });

  it('loads a draft saved with a format-1 code as auto-filled blocks', () => {
    const s = memory();
    const code = '1B' + 'CD' + 'AA'.repeat(19) + '.ABC.0';
    s.setItem('skylinedrop.draft', JSON.stringify({ code, cleared: null }));
    expect(loadDraft(s)!.city.blocks[0]).toEqual(autoFill('plain-3', 2));
  });

  it('treats an invalid cleared value as null', () => {
    const s = memory();
    saveDraft(s, recordClear(drawColumn(newEditor(), 4, 20), 300));
    const raw = JSON.parse(s.getItem('skylinedrop.draft') as string);
    s.setItem('skylinedrop.draft', JSON.stringify({ ...raw, cleared: -3 }));
    expect(loadDraft(s)?.clearedScore).toBeNull();
  });

  it('drops the cleared score when the draft was cleared under other rules', async () => {
    const s = memory();
    saveDraft(s, recordClear(drawColumn(newEditor(), 4, 20), 300));
    vi.resetModules();
    vi.doMock('../../src/game/rules', async (orig) => {
      const real = await orig<typeof import('../../src/game/rules')>();
      return { ...real, CURRENT_RULES: 2, getRules: (v: number) => (v === 2 ? real.getRules(1) : real.getRules(v)) };
    });
    try {
      const store = await import('../../src/shell/cityStore');
      const d = store.loadDraft(s);
      expect(d).not.toBeNull();
      expect(d!.clearedScore).toBeNull();
      expect(d!.city.heights[4]).toBe(4);
    } finally {
      vi.doUnmock('../../src/game/rules');
      vi.resetModules();
    }
  });

  it('round-trips an empty draft', () => {
    const s = memory();
    saveDraft(s, setName(newEditor(), 'zed'));
    expect(loadDraft(s)).toEqual(setName(newEditor(), 'zed'));
  });

  it('saves the draft name without trailing spaces', () => {
    const s = memory();
    saveDraft(s, setName(drawColumn(newEditor(), 4, 20), 'ab '));
    expect(loadDraft(s)?.name).toBe('AB');
  });

  it('swallows storage errors', () => {
    expect(() => saveDraft(throwing, newEditor())).not.toThrow();
    expect(() => saveDraft(null, newEditor())).not.toThrow();
    expect(loadDraft(throwing)).toBeNull();
  });
});

describe('per-city best', () => {
  it('round-trips and defaults to 0', () => {
    const s = memory();
    expect(readCityBest(s, 'k')).toBe(0);
    writeCityBest(s, 'k', 42);
    expect(readCityBest(s, 'k')).toBe(42);
    expect(readCityBest(s, 'other')).toBe(0);
  });

  it('swallows storage errors', () => {
    expect(readCityBest(throwing, 'k')).toBe(0);
    expect(readCityBest(null, 'k')).toBe(0);
    expect(() => writeCityBest(throwing, 'k', 1)).not.toThrow();
    expect(() => writeCityBest(null, 'k', 1)).not.toThrow();
  });
});
