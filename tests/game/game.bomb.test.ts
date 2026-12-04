import { describe, expect, it } from 'vitest';
import { newCityGame, newGame, step, type Damage } from '../../src/game/game';
import { COLS } from '../../src/game/grid';
import { getRules } from '../../src/game/rules';
import { cityWith, OPTS, run, runUntil, startedGame } from './helpers';

/** Plane x that puts a 16 px plane's centre over `col`. */
const over = (col: number) => col * 16;

describe('bombs', () => {
  it('removes three floors and scores them', () => {
    let s = startedGame({ city: cityWith({ 5: 6, 19: 1 }), plane: { x: over(5), row: 2 } });
    s = step(s, { pressed: true }, 0);
    expect(s.bomb).not.toBeNull();
    s = runUntil(s, (g) => g.bomb === null);
    expect(s.city.heights[5]).toBe(3);
    expect(s.score).toBe(3);
    expect(s.explosions).toHaveLength(1);
  });
});

describe('bombed columns', () => {
  it('lose their cap: a 5-floor plain-1 column hit once is two walls', () => {
    let s = startedGame({ city: cityWith({ 5: 5, 19: 1 }), plane: { x: over(5), row: 2 } });
    s = runUntil(step(s, { pressed: true }, 0), (g) => g.bomb === null);
    expect(s.city.heights[5]).toBe(2);
    expect(s.city.blocks[5]).toEqual([0, 0]);
  });

  it('are emptied when fully destroyed: a 2-floor column hit once has no blocks', () => {
    let s = startedGame({ city: cityWith({ 5: 2, 19: 1 }), plane: { x: over(5), row: 2 } });
    s = runUntil(step(s, { pressed: true }, 0), (g) => g.bomb === null);
    expect(s.city.heights[5]).toBe(0);
    expect(s.city.blocks[5]).toEqual([]);
  });
});

describe('bomb scoring', () => {
  it('removes a short building entirely and scores only what was there', () => {
    let s = startedGame({ city: cityWith({ 5: 2, 19: 1 }), plane: { x: over(5), row: 2 } });
    s = runUntil(step(s, { pressed: true }, 0), (g) => g.bomb === null);
    expect(s.city.heights[5]).toBe(0);
    expect(s.score).toBe(2);
  });

  it('multiplies floors by the level number', () => {
    let s = startedGame({ city: cityWith({ 5: 6, 19: 1 }), plane: { x: over(5), row: 2 }, level: 3 });
    s = runUntil(step(s, { pressed: true }, 0), (g) => g.bomb === null);
    expect(s.score).toBe(9);
  });
});

describe('one bomb at a time', () => {
  it('drops extra presses instead of queueing them', () => {
    let s = startedGame({ city: cityWith({ 5: 6, 8: 6, 19: 1 }), plane: { x: over(5), row: 2 } });
    s = step(s, { pressed: true }, 0);
    // Move the plane over column 8 and press again while the first bomb is still falling.
    s = step({ ...s, plane: { x: over(8), row: 2 } }, { pressed: true }, 16);
    expect(s.bomb?.col).toBe(5);
    s = runUntil(s, (g) => g.bomb === null);
    s = run(s, 2000);
    expect(s.bomb).toBeNull();
    expect(s.city.heights[5]).toBe(3);
    expect(s.city.heights[8]).toBe(6);
  });

  it('lets a bomb over empty ground just disappear', () => {
    let s = startedGame({ city: cityWith({ 19: 1 }), plane: { x: over(5), row: 2 } });
    s = step(s, { pressed: true }, 0);
    expect(s.bomb).not.toBeNull();
    s = runUntil(s, (g) => g.bomb === null);
    expect(s.score).toBe(0);
    expect(s.explosions).toHaveLength(0);
  });
});

describe('plane partly off-screen (Review Focus 4)', () => {
  it('ignores a press while the plane centre is left of the screen', () => {
    const s = step(startedGame({ plane: { x: -16, row: 2 } }), { pressed: true }, 0);
    expect(s.bomb).toBeNull();
  });

  it('ignores a press while the plane centre is right of the screen', () => {
    const s = step(startedGame({ plane: { x: 315, row: 2 } }), { pressed: true }, 0);
    expect(s.bomb).toBeNull();
  });
});

describe('damage', () => {
  const zero = Array<Damage>(COLS).fill(0);
  const hit = (s: ReturnType<typeof startedGame>) => runUntil(step(s, { pressed: true }, 0), (g) => g.bomb === null);

  it('is flames after a first hit that leaves floors, rubble after a second', () => {
    let s = startedGame({ city: cityWith({ 5: 8, 19: 1 }), plane: { x: over(5), row: 2 } });
    s = hit(s);
    expect(s.damage[5]).toBe(1);
    s = hit({ ...s, plane: { x: over(5), row: 2 } });
    expect(s.damage[5]).toBe(2);
    expect(s.damage.filter((d) => d !== 0)).toHaveLength(1);
  });

  it('is none when the hit empties the column', () => {
    const s = hit(startedGame({ city: cityWith({ 5: 2, 19: 1 }), plane: { x: over(5), row: 2 } }));
    expect(s.city.heights[5]).toBe(0);
    expect(s.damage[5]).toBe(0);
  });

  it('starts at zero in a new game and a new single-city game', () => {
    expect(newGame(OPTS).damage).toEqual(zero);
    expect(newCityGame({ city: cityWith({ 5: 3 }), rules: getRules(1)!, best: 0, challenge: null }).damage).toEqual(zero);
  });

  it('is cleared when a run starts from the title', () => {
    const dirty = { ...newGame(OPTS), damage: Array<Damage>(COLS).fill(2) };
    expect(step(dirty, { pressed: true }, 0).damage).toEqual(zero);
  });

  it('is cleared when the next level begins', () => {
    const s = { ...startedGame(), phase: 'landed' as const, timerMs: 1e6, damage: Array<Damage>(COLS).fill(1) };
    const next = step(s, { pressed: false }, 16);
    expect(next.phase).toBe('playing');
    expect(next.damage).toEqual(zero);
  });
});
