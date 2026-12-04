import { autoFill, BLOCKS, legacyType, MAX_BLOCKS, plainFamily } from '../game/blocks';
import type { City } from '../game/city';
import { COLS, MAX_FLOORS } from '../game/grid';
import { getRules } from '../game/rules';

/** A city plus who made it and what they scored, as carried in a share link. */
export interface SharedCity {
  rules: number;
  city: City;
  name: string;
  score: number;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const MAX_TYPE = 63;
const MAX_SCORE = 999_999;
const MAX_NAME = 10;
/** Format char + rules char + two chars per column. */
const HEAD_LEN = 2 + 2 * COLS;

/** Upper-case ASCII letters, digits and single spaces only; accents stripped; at most 10 chars. */
export function foldName(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .replace(/ +/g, ' ')
    .replace(/^ /, '')
    .slice(0, MAX_NAME);
}

export function displayName(name: string): string {
  return name === '' ? 'SOMEONE' : name;
}

/** Longest run a run char can express (also the tallest column). */
const MAX_RUN = MAX_FLOORS;

function isLegacyShaped(city: City): boolean {
  return city.blocks.every((col) => col.length === 0 || legacyType(col) !== null);
}

function encodeColumn2(col: readonly number[]): string {
  let out = ALPHABET[col.length]!;
  for (let i = 0; i < col.length; ) {
    let j = i;
    while (j < col.length && col[j] === col[i] && j - i < MAX_RUN) j++;
    out += ALPHABET[col[i]!]!;
    if (j - i >= 2) out += ALPHABET[MAX_BLOCKS + (j - i) - 2]!;
    i = j;
  }
  return out;
}

function encodeHead(c: Pick<SharedCity, 'rules' | 'city'>): string {
  const { city } = c;
  if (isLegacyShaped(city)) {
    let out = '1' + ALPHABET[c.rules]!;
    for (let i = 0; i < COLS; i++) out += ALPHABET[city.heights[i]!]! + ALPHABET[city.heights[i]! === 0 ? 0 : legacyType(city.blocks[i]!)!]!;
    return out;
  }
  let out = '2' + ALPHABET[c.rules]!;
  for (let i = 0; i < COLS; i++) out += encodeColumn2(city.blocks[i]!);
  return out;
}

export function encodeCity(c: SharedCity): string {
  // Name sits before the score so a code always ends in a base-36 digit (linkifiers strip trailing . and _).
  return `${encodeHead(c)}.${c.name.trimEnd().replace(/ /g, '_')}.${c.score.toString(36)}`;
}

/** The rules and columns part of the code: identifies a city regardless of who shared it. Always canonical. */
export function cityKey(c: Pick<SharedCity, 'rules' | 'city'>): string {
  return encodeHead(c);
}

/** Format 1: fixed width, two chars per column (height, legacy building type). */
function decodeHead1(head: string): City | null {
  if (head.length !== HEAD_LEN) return null;
  const heights: number[] = [];
  const blocks: number[][] = [];
  for (let i = 0; i < COLS; i++) {
    const h = ALPHABET.indexOf(head[2 + 2 * i]!);
    const t = ALPHABET.indexOf(head[3 + 2 * i]!);
    if (h > MAX_FLOORS || t > MAX_TYPE) return null;
    if ((h === 0) !== (t === 0)) return null;
    heights.push(h);
    blocks.push(autoFill(plainFamily(t), h));
  }
  return { heights, blocks };
}

/** Format 2: per column a height char then block tokens (block char, optional run char), bottom to top. */
function decodeHead2(head: string): City | null {
  const heights: number[] = [];
  const blocks: number[][] = [];
  let pos = 2;
  for (let i = 0; i < COLS; i++) {
    if (pos >= head.length) return null;
    const h = ALPHABET.indexOf(head[pos++]!);
    if (h < 0 || h > MAX_FLOORS) return null;
    const col: number[] = [];
    while (col.length < h) {
      if (pos >= head.length) return null;
      const b = ALPHABET.indexOf(head[pos++]!);
      if (b < 0 || b >= BLOCKS.length) return null;
      let run = 1;
      const r = ALPHABET.indexOf(head[pos] ?? '');
      if (r >= MAX_BLOCKS) {
        run = r - MAX_BLOCKS + 2;
        pos++;
      }
      if (run > MAX_RUN || col.length + run > h) return null;
      for (let k = 0; k < run; k++) col.push(b);
    }
    heights.push(h);
    blocks.push(col);
  }
  return pos === head.length ? { heights, blocks } : null;
}

/** Strict decode for shared links: a city with nothing built is rejected. */
export function decodeCity(code: string): SharedCity | null {
  const c = decodeCityAllowEmpty(code);
  return c !== null && c.city.heights.some((h) => h > 0) ? c : null;
}

/** Like decodeCity but accepts an all-empty city; only for the editor draft. */
export function decodeCityAllowEmpty(code: string): SharedCity | null {
  const parts = code.split('.');
  if (parts.length !== 3) return null;
  const [head, nameStr, scoreStr] = parts as [string, string, string];
  if (!/^[A-Za-z0-9_-]+$/.test(head)) return null;
  if (head[0] !== '1' && head[0] !== '2') return null;

  const rules = ALPHABET.indexOf(head[1]!);
  if (getRules(rules) === null) return null;

  const city = head[0] === '1' ? decodeHead1(head) : decodeHead2(head);
  if (city === null) return null;

  if (!/^[0-9a-z]+$/.test(scoreStr)) return null;
  if (scoreStr.length > 1 && scoreStr.startsWith('0')) return null;
  const score = parseInt(scoreStr, 36);
  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) return null;

  if (!/^[A-Z0-9_]*$/.test(nameStr)) return null;
  const name = nameStr.replace(/_/g, ' ');
  if (name.endsWith(' ')) return null;
  if (name.length > MAX_NAME || foldName(name) !== name) return null;

  return { rules, city, name, score };
}
