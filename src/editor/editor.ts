import { autoFill, BLOCKS, FAMILIES } from '../game/blocks';
import { stampById } from './stamps';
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

/** Catalogue index of a family's wall block. */
export function wallOf(family: string): number {
  return BLOCKS.findIndex((b) => b.family === family && b.role === 'wall');
}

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
  const old = e.city.blocks[col]!;
  const column = autoFill(e.family, height);
  if (e.city.heights[col] === height && (sameColumn(old, column) || hasFamily(old, e.family))) return e;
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
  let heights: number[] | null = null;
  let blocks: number[][] | null = null;
  stamp.columns.slice(0, COLS - col).forEach((column, i) => {
    if (sameColumn(e.city.blocks[col + i]!, column)) return;
    heights ??= e.city.heights.slice();
    blocks ??= e.city.blocks.slice();
    heights[col + i] = column.length;
    blocks[col + i] = column.slice();
  });
  if (!heights || !blocks) return e;
  return { ...e, city: { heights, blocks }, clearedScore: null };
}

export function applyAt(e: EditorState, col: number, row: number): EditorState {
  if (e.mode === 'paint') return paintBlock(e, col, row);
  if (e.mode === 'stamp') return placeStamp(e, col);
  return drawColumn(e, col, row);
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

/** Cells after `from` up to and including `to`, stepping along the line between them (no duplicates). */
export function cellsBetween(
  from: { col: number; row: number },
  to: { col: number; row: number },
): { col: number; row: number }[] {
  const steps = Math.max(Math.abs(to.col - from.col), Math.abs(to.row - from.row));
  const cells: { col: number; row: number }[] = [];
  for (let i = 1; i <= steps; i++) {
    const col = Math.round(from.col + ((to.col - from.col) * i) / steps);
    const row = Math.round(from.row + ((to.row - from.row) * i) / steps);
    const last = cells[cells.length - 1] ?? from;
    if (last.col !== col || last.row !== row) cells.push({ col, row });
  }
  return cells;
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

export function clearAll(e: EditorState): EditorState {
  return { ...newEditor(), mode: e.mode, family: e.family, brush: e.brush, stamp: e.stamp, name: e.name };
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
