import { autoFill, BLOCKS, blockIndex, FAMILIES, plainFamily, plainNumber, RECIPES } from './blocks';
import { COLS, MAX_FLOORS } from './grid';
import { nextRandom } from './rng';
import { STAMPS } from './stamps';

export interface City {
  /** Floors per column (length COLS); 0 = empty. */
  heights: number[];
  /** Block catalogue indices per column, bottom to top; `blocks[c].length === heights[c]`. */
  blocks: number[][];
}

/** A city with nothing built. */
export function emptyCity(): City {
  return { heights: Array<number>(COLS).fill(0), blocks: Array.from({ length: COLS }, () => []) };
}

export interface CityOptions {
  rngState: number;
  buildingTypes: number;
  /** Building families the city may use; all of them when left out. Only looks depend on this, never heights. */
  families?: readonly string[];
  /** Can a player clear this city on this level? Decides how much of the drawn city is kept. */
  isClearable: (city: City) => boolean;
}

/** Seed of the looks stream: separate from the main stream so heights and layout never depend on looks. */
function looksSeed(rngState: number, level: number): number {
  return (rngState ^ 0x5bd1e995 ^ Math.imul(level, 0x9e3779b1)) | 0;
}

/**
 * Looks families: the column's plain option, or one of the themed families. Every non-plain family in
 * the catalogue, in catalogue order; that order feeds the looks stream, so new families go last.
 */
export const THEMED: readonly string[] = FAMILIES.filter((f) => plainNumber(f) === null);

/**
 * A column dressed like a stamp column: the stamp column's family, filled to `height`. The stamp's
 * special bottom piece (e.g. the fortress gate) replaces the plain base once there are 2+ floors.
 */
export function dressColumn(stampColumn: readonly number[], height: number): number[] {
  const first = stampColumn[0]!;
  const family = BLOCKS[first]!.family;
  const column = autoFill(family, height);
  const base = RECIPES[family]?.base[0];
  if (height >= 2 && base !== undefined && first !== blockIndex(base)) column[0] = first;
  return column;
}

/** Each column's blocks, plus where landmark stamps were placed (`start` = first column). */
interface Looks {
  blocks: number[][];
  landmarks: { stamp: string; start: number }[];
}

/**
 * Decides every column's looks from the looks stream only: runs of adjacent buildings may be dressed
 * as a landmark stamp (at most 2 per city), the rest get a family each. Only `families` are used,
 * and a landmark only when they cover all of it. Pure.
 */
export function chooseLooks(
  heights: readonly number[],
  types: readonly number[],
  seed: number,
  families: readonly string[] = FAMILIES,
): Looks {
  const plain = families.some((f) => plainNumber(f) !== null);
  const themed = THEMED.filter((f) => families.includes(f));
  const stamps = STAMPS.filter((s) => s.columns.flat().every((b) => families.includes(BLOCKS[b]!.family)));
  let state = seed;
  const rand = (): number => {
    const [v, next] = nextRandom(state);
    state = next;
    return v;
  };
  const blocks: number[][] = heights.map(() => []);
  const chosen: (string | null)[] = heights.map(() => null);
  const landmarks: Looks['landmarks'] = [];
  let c = 0;
  while (c < heights.length) {
    if (heights[c]! <= 0) {
      c++;
      continue;
    }
    let end = c;
    while (end < heights.length && heights[end]! > 0) end++;
    let start = c;
    c = end;
    if (landmarks.length < 2 && rand() < 0.4) {
      const fits = stamps.filter((s) => s.columns.length <= end - start);
      if (fits.length) {
        const stamp = fits[Math.floor(rand() * fits.length)]!;
        stamp.columns.forEach((col, i) => {
          blocks[start + i] = dressColumn(col, heights[start + i]!);
        });
        landmarks.push({ stamp: stamp.id, start });
        start += stamp.columns.length;
      }
    }
    for (let k = start; k < end; k++) {
      const left = k > start ? chosen[k - 1] : null;
      if (left && rand() < 0.5) {
        chosen[k] = left;
      } else {
        const options = plain ? [plainFamily(types[k]!), ...themed] : themed;
        chosen[k] = options[Math.floor(rand() * options.length)]!;
      }
      blocks[k] = autoFill(chosen[k]!, heights[k]!);
    }
  }
  return { blocks, landmarks };
}

/**
 * A random city for `level` that `isClearable` accepts. Pure: returns the advanced rng state.
 *
 * Draw a skyline from the level's growth table, then — if it's too much — remove whole
 * buildings in a random order (fewest removals that pass) so the skyline stays tall and
 * varied. Only if a single building is still too much is its height lowered.
 */
export function generateCity(level: number, opts: CityOptions): { city: City; rngState: number } {
  let rng = opts.rngState;
  const rand = (): number => {
    const [v, next] = nextRandom(rng);
    rng = next;
    return v;
  };
  const randInt = (lo: number, hi: number): number => lo + Math.floor(rand() * (hi - lo + 1));
  const shuffle = (list: number[], count = list.length): number[] => {
    const a = list.slice();
    for (let i = 0; i < count; i++) {
      const j = randInt(i, a.length - 1);
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
    return a;
  };

  const occupied = Math.min(8 + 2 * (level - 1), 18);
  // MAX_FLOORS is the tallest a single building can be and still be cleared one bomb per pass with slack.
  const maxH = Math.min(4 + level, MAX_FLOORS);
  const minH = Math.min(1 + Math.floor((level - 1) / 2), maxH);

  const cols = shuffle(Array.from({ length: COLS }, (_, i) => i), occupied).slice(0, occupied);
  const heights = Array<number>(COLS).fill(0);
  const types = Array<number>(COLS).fill(0);
  for (const c of cols) {
    heights[c] = randInt(minH, maxH);
    types[c] = randInt(1, opts.buildingTypes);
  }
  const removalOrder = shuffle(cols);
  const blocks = heights.map((h, c) => autoFill(plainFamily(types[c]!), h));

  const without = (k: number): City => {
    const h = heights.slice();
    const b = blocks.slice();
    for (const c of removalOrder.slice(0, k)) {
      h[c] = 0;
      b[c] = [];
    }
    return { heights: h, blocks: b };
  };

  // Fewest removals that pass: binary search (removing buildings only makes it easier),
  // then step forward in case the predicate isn't perfectly monotone.
  let lo = 0;
  let hi = occupied - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (opts.isClearable(without(mid))) hi = mid;
    else lo = mid + 1;
  }
  let city: City | undefined;
  for (let k = lo; k < occupied && !city; k++) {
    const candidate = without(k);
    if (opts.isClearable(candidate)) city = candidate;
  }

  if (!city) {
    // Even one building is too much: lower the last one until it passes (1 floor always does).
    city = without(occupied - 1);
    const c = city.heights.findIndex((h) => h > 0);
    while (city.heights[c]! > 1 && !opts.isClearable(city)) {
      city.heights[c]! -= 1;
      city.blocks[c] = autoFill(plainFamily(types[c]!), city.heights[c]!);
    }
  }

  city.blocks = chooseLooks(city.heights, types, looksSeed(opts.rngState, level), opts.families).blocks;
  return { city, rngState: rng };
}
