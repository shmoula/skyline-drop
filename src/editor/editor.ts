import { autoFill, BLOCKS, FAMILIES, wallOf } from '../game/blocks';
import { stampById } from '../game/stamps';
import { foldName, type SharedCity } from '../city/code';
import type { City } from '../game/city';
import { COLS, GROUND_ROW, MAX_FLOORS } from '../game/grid';

export type EditorMode = 'draw' | 'paint' | 'stamp';

export interface EditorState {
  city: City;
  mode: EditorMode;
  /** Family used by draw mode to fill columns. */
  family: string;
  /** Block index that paint mode sets. */
  brush: number;
  /** Stamp id that stamp mode places. */
  stamp: string;
  name: string;
  /** Best score from clearing this exact city, or null when not cleared since the last edit. */
  clearedScore: number | null;
}

const DEFAULT_FAMILY = 'plain-1';

export function newEditor(): EditorState {
  return {
    city: { heights: new Array<number>(COLS).fill(0), blocks: Array.from({ length: COLS }, () => []) },
    mode: 'draw',
    family: DEFAULT_FAMILY,
    brush: wallOf(DEFAULT_FAMILY),
    stamp: 'clock-tower',
    name: '',
    clearedScore: null,
  };
}

const validCol = (col: number) => Number.isInteger(col) && col >= 0 && col < COLS;

function sameColumn(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** True when at least one block of the column belongs to the family. */
function hasFamily(column: readonly number[], family: string): boolean {
  return column.some((i) => BLOCKS[i]?.family === family);
}

/** Set a column's height from the touched row, filled by the family; returns `e` itself when nothing changes. */
export function drawColumn(e: EditorState, col: number, row: number): EditorState {
  if (!validCol(col)) return e;
  const height = Math.max(0, Math.min(MAX_FLOORS, GROUND_ROW - row));
  if (e.city.heights[col] === height && (height === 0 || hasFamily(e.city.blocks[col]!, e.family))) return e;
  const column = autoFill(e.family, height);
  const heights = e.city.heights.slice();
  const blocks = e.city.blocks.slice();
  heights[col] = height;
  blocks[col] = column;
  return { ...e, city: { heights, blocks }, clearedScore: null };
}

/** Set one existing floor to the brush; taps above the building, on the ground or off-grid change nothing. */
export function paintBlock(e: EditorState, col: number, row: number): EditorState {
  if (!validCol(col) || !Number.isInteger(row)) return e;
  const k = GROUND_ROW - 1 - row;
  const old = e.city.blocks[col]!;
  if (k < 0 || k >= e.city.heights[col]! || old[k] === e.brush) return e;
  const blocks = e.city.blocks.slice();
  blocks[col] = old.map((b, i) => (i === k ? e.brush : b));
  return { ...e, city: { heights: e.city.heights, blocks }, clearedScore: null };
}

/** Replace columns from `col` rightwards with the current stamp, clipped at the grid edge. */
export function placeStamp(e: EditorState, col: number): EditorState {
  const stamp = stampById(e.stamp);
  if (!stamp || !validCol(col)) return e;
  const columns = stamp.columns.slice(0, COLS - col);
  if (columns.every((column, i) => sameColumn(e.city.blocks[col + i]!, column))) return e;
  const heights = e.city.heights.slice();
  const blocks = e.city.blocks.slice();
  columns.forEach((column, i) => {
    heights[col + i] = column.length;
    blocks[col + i] = column.slice();
  });
  return { ...e, city: { heights, blocks }, clearedScore: null };
}

export function applyAt(e: EditorState, col: number, row: number): EditorState {
  if (e.mode === 'paint') return paintBlock(e, col, row);
  if (e.mode === 'stamp') return placeStamp(e, col);
  return drawColumn(e, col, row);
}

/** A grid cell under the pointer. */
export interface Cell {
  col: number;
  row: number;
}

/**
 * Every cell the segment from the centre of `from` to the centre of `to` passes through, after `from`
 * and up to and including `to`. Each step moves one column or one row, so no crossed cell is skipped;
 * where the segment passes exactly through a corner, the column step comes first.
 */
function cellsBetween(from: Cell, to: Cell): Cell[] {
  const nx = Math.abs(to.col - from.col);
  const ny = Math.abs(to.row - from.row);
  const sx = Math.sign(to.col - from.col);
  const sy = Math.sign(to.row - from.row);
  const cells: Cell[] = [];
  let { col, row } = from;
  for (let ix = 0, iy = 0; ix < nx || iy < ny; ) {
    // Which boundary does the segment reach first: the next column line at (ix + 0.5) / nx of the way,
    // or the next row line at (iy + 0.5) / ny? Compared without division.
    if ((1 + 2 * ix) * ny <= (1 + 2 * iy) * nx && ix < nx) {
      col += sx;
      ix++;
    } else {
      row += sy;
      iy++;
    }
    cells.push({ col, row });
  }
  return cells;
}

/** Draw every column after `from` up to `to`, interpolating the row; the same column redraws `to` itself. */
function drawSpan(e: EditorState, from: Cell, to: Cell): EditorState {
  const span = Math.abs(to.col - from.col);
  if (span === 0) return drawColumn(e, to.col, to.row);
  let next = e;
  for (let i = 1; i <= span; i++) {
    const c = from.col + Math.sign(to.col - from.col) * i;
    next = drawColumn(next, c, Math.round(from.row + ((to.row - from.row) * i) / span));
  }
  return next;
}

/**
 * Continue a drag from `from` (the last cell applied, or null when the stroke re-enters) to `to`.
 * Pointer samples are sparse, so draw sets each column crossed and paint each cell crossed;
 * stamp does nothing (a stamp is placed on pointer down only).
 */
export function applyStroke(e: EditorState, from: Cell | null, to: Cell): EditorState {
  if (e.mode === 'stamp') return e;
  if (e.mode === 'draw') return drawSpan(e, from ?? to, to);
  let next = e;
  for (const c of from ? cellsBetween(from, to) : [to]) next = paintBlock(next, c.col, c.row);
  return next;
}

export function setMode(e: EditorState, mode: EditorMode): EditorState {
  if (mode !== 'draw' && mode !== 'paint' && mode !== 'stamp') return e;
  return mode === e.mode ? e : { ...e, mode };
}

export function setFamily(e: EditorState, family: string): EditorState {
  if (family === e.family) return e;
  const wall = wallOf(family);
  if (!FAMILIES.includes(family) || wall < 0) return e;
  return { ...e, family, brush: wall };
}

export function setBrush(e: EditorState, index: number): EditorState {
  if (!Number.isInteger(index) || index < 0 || index >= BLOCKS.length) return e;
  return index === e.brush ? e : { ...e, brush: index };
}

export function setStamp(e: EditorState, id: string): EditorState {
  if (!stampById(id)) return e;
  return id === e.stamp ? e : { ...e, stamp: id };
}

export function setName(e: EditorState, raw: string): EditorState {
  return { ...e, name: foldName(raw) };
}

/** Empty the city, keeping the tools and the name. */
export function clearAll(e: EditorState): EditorState {
  return { ...e, city: newEditor().city, clearedScore: null };
}

export function recordClear(e: EditorState, score: number): EditorState {
  return { ...e, clearedScore: Math.max(e.clearedScore ?? 0, score) };
}

export function canPlay(e: EditorState): boolean {
  return e.city.heights.some((h) => h > 0);
}

export function canShare(e: EditorState): boolean {
  return e.clearedScore !== null;
}

export function toShared(e: EditorState, rules: number): SharedCity {
  if (e.clearedScore === null) throw new Error('City must be cleared before sharing');
  return { rules, city: e.city, name: e.name.trimEnd(), score: e.clearedScore };
}
