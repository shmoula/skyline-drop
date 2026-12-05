import { describe, expect, it } from 'vitest';
import {
  applyAt, applyStroke, canPlay, canShare, clearAll, drawColumn, newEditor, paintBlock, placeStamp, recordClear, setBrush, setFamily,
  setMode, setName, setStamp, toShared,
} from '../../src/editor/editor';
import { stampById } from '../../src/editor/stamps';
import { autoFill, blockIndex } from '../../src/game/blocks';
import { COLS, GROUND_ROW } from '../../src/game/grid';

describe('editor state', () => {
  it('draw sets column top to touched row', () => {
    const e = drawColumn(newEditor(), 4, 20);
    expect(e.city.heights[4]).toBe(4);
    expect(e.city.blocks[4]).toEqual([0, 0, 0, 1]);
  });

  it('draw with family plain-2 builds plain-2 blocks', () => {
    const e = drawColumn(setFamily(newEditor(), 'plain-2'), 4, 21);
    expect(e.city.heights[4]).toBe(3);
    expect(e.city.blocks[4]).toEqual([2, 2, 3]);
  });

  it('draw clamps to 14 floors and ground empties', () => {
    let e = drawColumn(newEditor(), 4, 2);
    expect(e.city.heights[4]).toBe(14);
    e = drawColumn(e, 4, 24);
    expect(e.city.heights[4]).toBe(0);
    expect(e.city.blocks[4]).toEqual([]);
  });

  it('ignores columns outside the grid', () => {
    const e = newEditor();
    expect(drawColumn(e, -1, 20)).toBe(e);
    expect(drawColumn(e, 20, 20)).toBe(e);
  });

  it('real edits re-lock sharing; no-op repaint does not', () => {
    const e = recordClear(drawColumn(newEditor(), 4, 20), 300);
    expect(drawColumn(e, 4, 20)).toBe(e);
    expect(canShare(drawColumn(e, 5, 20))).toBe(false);
    expect(canShare(setFamily(e, 'plain-2'))).toBe(true);
  });

  it('recordClear keeps the best', () => {
    expect(recordClear(recordClear(drawColumn(newEditor(), 1, 20), 300), 200).clearedScore).toBe(300);
  });

  it('setName folds', () => expect(setName(newEditor(), 'Vašek').name).toBe('VASEK'));

  it('empty city cannot be played', () => expect(canPlay(newEditor())).toBe(false));

  it('painted city can be played', () => expect(canPlay(drawColumn(newEditor(), 0, 20))).toBe(true));

  it('clearAll resets the city and clearedScore but keeps the tools and name', () => {
    let e = setName(setStamp(setMode(setFamily(newEditor(), 'tower'), 'stamp'), 'fortress'), 'abc');
    e = setBrush(e, 3);
    const c = clearAll(recordClear(drawColumn(e, 4, 20), 300));
    expect(canPlay(c)).toBe(false);
    expect(c.clearedScore).toBeNull();
    expect([c.mode, c.family, c.brush, c.stamp, c.name]).toEqual(['stamp', 'tower', 3, 'fortress', 'ABC']);
  });

  it('toShared throws until cleared, then carries score and rules', () => {
    const e = setName(drawColumn(newEditor(), 4, 20), 'abc');
    expect(() => toShared(e, 1)).toThrow();
    const s = toShared(recordClear(e, 300), 1);
    expect(s.rules).toBe(1);
    expect(s.score).toBe(300);
    expect(s.name).toBe('ABC');
    expect(s.city.heights[4]).toBe(4);
  });

  it('toShared trims trailing spaces from the name', () => {
    const e = recordClear(setName(drawColumn(newEditor(), 4, 20), 'ab '), 300);
    expect(e.name).toBe('AB ');
    expect(toShared(e, 1).name).toBe('AB');
  });

  it('starts in draw mode with plain-1 and the clock tower', () => {
    const e = newEditor();
    expect([e.mode, e.family, e.brush, e.stamp]).toEqual(['draw', 'plain-1', blockIndex('plain-1.wall'), 'clock-tower']);
  });
});

describe('draw mode', () => {
  it('fills the column from the family recipe', () => {
    const e = drawColumn(setFamily(newEditor(), 'tower'), 3, GROUND_ROW - 6);
    expect(e.city.heights[3]).toBe(6);
    expect(e.city.blocks[3]).toEqual(autoFill('tower', 6));
  });

  it('keeps painted blocks when redrawing the same height', () => {
    const drawn = drawColumn(newEditor(), 3, GROUND_ROW - 3);
    const painted = paintBlock(setBrush(drawn, blockIndex('plain-1.cap')), 3, GROUND_ROW - 2);
    expect(painted).not.toBe(drawn);
    expect(drawColumn(painted, 3, GROUND_ROW - 3)).toBe(painted);
  });

  it('keeps a mixed column with a block painted from another family', () => {
    const tower = drawColumn(setFamily(newEditor(), 'tower'), 3, GROUND_ROW - 6);
    const painted = paintBlock(setBrush(tower, blockIndex('cathedral.wall')), 3, GROUND_ROW - 3);
    expect(painted).not.toBe(tower);
    expect(drawColumn(painted, 3, GROUND_ROW - 6)).toBe(painted);
    const taller = drawColumn(painted, 3, GROUND_ROW - 7);
    expect(taller.city.blocks[3]).toEqual(autoFill('tower', 7));
  });

  it('is a no-op to redraw a column in the same family at the same height', () => {
    const e = drawColumn(setFamily(newEditor(), 'tower'), 3, GROUND_ROW - 6);
    expect(drawColumn(setFamily(e, 'tower'), 3, GROUND_ROW - 6)).toBe(e);
  });

  it('refills the column when the family differs at the same height', () => {
    const e = drawColumn(newEditor(), 3, GROUND_ROW - 4);
    const f = drawColumn(setFamily(e, 'fortress'), 3, GROUND_ROW - 4);
    expect(f).not.toBe(e);
    expect(f.city.blocks[3]).toEqual(autoFill('fortress', 4));
  });

  it('is a no-op at height 0 on an empty column', () => {
    const e = newEditor();
    expect(drawColumn(e, 3, GROUND_ROW)).toBe(e);
  });
});

describe('paint mode', () => {
  const wall2 = blockIndex('plain-2.wall');
  const base = () => recordClear(drawColumn(newEditor(), 5, GROUND_ROW - 3), 300);

  it('changes one existing floor and clears the cleared state', () => {
    const b = base();
    const e = paintBlock(setBrush(b, wall2), 5, GROUND_ROW - 2);
    expect(e.city.blocks[5]).toEqual([b.city.blocks[5]![0], wall2, b.city.blocks[5]![2]]);
    expect(e.city.heights).toBe(b.city.heights);
    expect(e.clearedScore).toBeNull();
    expect(b.city.blocks[5]).toEqual(autoFill('plain-1', 3));
  });

  it('returns the same state for taps above, on the ground or off-grid', () => {
    const e = setBrush(base(), wall2);
    expect(paintBlock(e, 5, GROUND_ROW - 4)).toBe(e);
    expect(paintBlock(e, 5, GROUND_ROW)).toBe(e);
    expect(paintBlock(e, -1, GROUND_ROW - 1)).toBe(e);
    expect(paintBlock(e, COLS, GROUND_ROW - 1)).toBe(e);
    expect(paintBlock(e, 1.5, GROUND_ROW - 1)).toBe(e);
    expect(paintBlock(e, 5, 21.5)).toBe(e);
    expect(e.clearedScore).toBe(300);
  });

  it('returns the same state when the floor already has the brush', () => {
    const e = base();
    expect(paintBlock(e, 5, GROUND_ROW - 1)).toBe(e);
  });
});

describe('stamp mode', () => {
  const stampAt = (id: string, col: number) => placeStamp(setStamp(newEditor(), id), col);

  it('fills the columns of the stamp', () => {
    const e = stampAt('fortress', 0);
    const s = stampById('fortress')!;
    s.columns.forEach((c, i) => {
      expect(e.city.blocks[i]).toEqual(c);
      expect(e.city.heights[i]).toBe(c.length);
    });
    expect(e.city.heights[5]).toBe(0);
  });

  it('clips at the right edge', () => {
    const e = stampAt('fortress', 17);
    const s = stampById('fortress')!;
    expect(e.city.blocks.slice(17)).toEqual(s.columns.slice(0, 3));
    expect(e.city.blocks.slice(0, 17).every((b) => b.length === 0)).toBe(true);
    expect(e.city.blocks).toHaveLength(COLS);
  });

  it('places only the first column on the last column', () => {
    const e = stampAt('cathedral', 19);
    expect(e.city.blocks[19]).toEqual(stampById('cathedral')!.columns[0]);
    expect(e.city.heights[18]).toBe(0);
  });

  it('clears the cleared state, and the same stamp twice is the same object', () => {
    const c = recordClear(drawColumn(newEditor(), 0, GROUND_ROW - 2), 300);
    const e = placeStamp(c, 4);
    expect(e.clearedScore).toBeNull();
    expect(placeStamp(e, 4)).toBe(e);
  });

  it('rejects off-grid columns', () => {
    const e = recordClear(newEditor(), 5);
    expect(placeStamp(e, -1)).toBe(e);
    expect(placeStamp(e, COLS)).toBe(e);
    expect(placeStamp(e, 2.5)).toBe(e);
  });
});

describe('setters and dispatch', () => {
  it('setFamily sets the brush to the family wall', () => {
    const e = setFamily(newEditor(), 'cathedral');
    expect(e.family).toBe('cathedral');
    expect(e.brush).toBe(blockIndex('cathedral.wall'));
  });

  it('setters ignore unknown values and keep clearedScore', () => {
    const e = recordClear(newEditor(), 100);
    expect(setFamily(e, 'nope')).toBe(e);
    expect(setBrush(e, 99)).toBe(e);
    expect(setBrush(e, -1)).toBe(e);
    expect(setBrush(e, 1.5)).toBe(e);
    expect(setStamp(e, 'nope')).toBe(e);
    expect(setMode(e, 'nope' as never)).toBe(e);
    expect(setMode(e, 'paint').clearedScore).toBe(100);
    expect(setFamily(e, 'tower').clearedScore).toBe(100);
    expect(setBrush(e, 3).clearedScore).toBe(100);
    expect(setStamp(e, 'plant').clearedScore).toBe(100);
  });

  it('applyAt dispatches by mode', () => {
    const e = newEditor();
    expect(applyAt(e, 2, GROUND_ROW - 2).city.heights[2]).toBe(2);
    expect(applyAt(setMode(e, 'stamp'), 2, 0).city.blocks[2]).toEqual(stampById('clock-tower')!.columns[0]);
    const drawn = applyAt(e, 2, GROUND_ROW - 2);
    const p = applyAt(setBrush(setMode(drawn, 'paint'), blockIndex('plain-3.wall')), 2, GROUND_ROW - 1);
    expect(p.city.blocks[2]![0]).toBe(blockIndex('plain-3.wall'));
    expect(p.city.heights[2]).toBe(2);
  });
});

describe('setFamily', () => {
  it('keeps the brush when the family is unchanged', () => {
    const e = setBrush(newEditor(), blockIndex('plain-2.cap'));
    expect(setFamily(e, e.family)).toBe(e);
  });
});

describe('applyStroke', () => {
  const G = GROUND_ROW;

  it('draws every column crossed after the start, interpolating the height', () => {
    const e = applyStroke(newEditor(), { col: 2, row: G - 2 }, { col: 5, row: G - 5 });
    expect(e.city.heights.slice(2, 6)).toEqual([0, 3, 4, 5]);
  });

  it('draws only the target column when the stroke re-enters', () => {
    const e = applyStroke(newEditor(), null, { col: 5, row: G - 5 });
    expect(e.city.heights.filter((h) => h > 0)).toEqual([5]);
    expect(e.city.heights[5]).toBe(5);
  });

  /** Paint a stroke over a block of 8-floor columns; returns the painted cells as "col:floor". */
  const paintStroke = (from: { col: number; row: number }, to: { col: number; row: number }) => {
    let city = newEditor();
    for (let c = 0; c <= 8; c++) city = drawColumn(city, c, G - 8);
    const brush = blockIndex('plain-3.wall');
    const e = applyStroke(setBrush(setMode(city, 'paint'), brush), from, to);
    return e.city.blocks.flatMap((col, c) => col.flatMap((b, k) => (b === brush ? [`${c}:${k}`] : []))).sort();
  };

  it('paints every cell the line crosses, skipping the start (column first at a corner)', () => {
    // From (5, floor 0) to (4, floor 3): the line passes exactly through a corner after floor 1.
    expect(paintStroke({ col: 5, row: G - 1 }, { col: 4, row: G - 4 })).toEqual(['4:1', '4:2', '4:3', '5:1']);
  });

  it('paints a crossed cell that rounding would skip on a shallow stroke', () => {
    // (2,22) -> (4,21) also crosses (3,21).
    expect(paintStroke({ col: 2, row: 22 }, { col: 4, row: 21 })).toEqual(['3:1', '3:2', '4:2']);
  });

  it('paints a crossed cell that rounding would skip on a steep stroke', () => {
    // (2,22) -> (3,18) also crosses (2,20).
    expect(paintStroke({ col: 2, row: 22 }, { col: 3, row: 18 })).toEqual(['2:2', '2:3', '3:3', '3:4', '3:5']);
  });

  it('paints straight strokes cell by cell', () => {
    expect(paintStroke({ col: 1, row: 22 }, { col: 4, row: 22 })).toEqual(['2:1', '3:1', '4:1']);
    expect(paintStroke({ col: 1, row: 22 }, { col: 1, row: 19 })).toEqual(['1:2', '1:3', '1:4']);
  });

  it('does nothing in stamp mode', () => {
    const e = setMode(newEditor(), 'stamp');
    expect(applyStroke(e, { col: 2, row: 5 }, { col: 5, row: 5 })).toBe(e);
  });
});
