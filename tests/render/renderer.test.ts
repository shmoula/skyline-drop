import { describe, expect, it } from 'vitest';
import { createRenderer } from '../../src/render/renderer';
import type { Skin } from '../../src/skin/types';
import { newCityGame, newGame, step } from '../../src/game/game';
import { getRules } from '../../src/game/rules';
import { cityWith, OPTS, startedGame } from '../game/helpers';

type Img = { width: number; height: number; tag: string };
const img = (tag: string, width = 16, height = 8): Img => ({ width, height, tag });

const skin: Skin<Img> = {
  manifest: {
    name: 'test',
    buildingTypes: 3,
    font: { charWidth: 8, charHeight: 8 },
    planeFrames: 2,
    explosionFrames: 1,
    colours: { background: '#FFFFFF' },
  },
  plane: img('plane', 32),
  bomb: img('bomb', 4),
  explosion: null,
  ground: img('ground'),
  background: null,
  flames: null,
  rubble: null,
  font: img('font', 128, 32),
  blocks: [img('block'), img('block'), img('block'), img('block')],
};

/** A 2D context that only records which skin images were drawn, and the text drawn with the font. */
function recorder() {
  const drawn: string[] = [];
  const letters: { char: string; x: number; y: number }[] = [];
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    fillRect() {},
    drawImage(i: Img, sx: number, sy: number, _w: number, _h: number, x: number, y: number) {
      drawn.push(i.tag);
      if (i.tag === 'font') letters.push({ char: String.fromCharCode(32 + (sy / 8) * 16 + sx / 8), x, y });
    },
  };
  /** What a player reads on each line of text, left to right, keeping gaps between texts as spaces. */
  const lines = () => {
    const rows = new Map<number, string[]>();
    for (const { char, x, y } of letters) {
      const row = rows.get(y) ?? Array<string>(40).fill(' ');
      if (char !== ' ' && row[Math.floor(x / 8)] !== ' ') throw new Error(`"${char}" drawn over "${row[Math.floor(x / 8)]}"`);
      if (char !== ' ') row[Math.floor(x / 8)] = char;
      rows.set(y, row);
    }
    return [...rows.values()].map((r) => r.join('').trim().replace(/ {2,}/g, ' | '));
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawn, lines };
}

describe('renderer text', () => {
  const show = (s: Parameters<ReturnType<typeof createRenderer>['draw']>[0], title = 'Test') => {
    const frame = recorder();
    createRenderer(frame.ctx, skin as unknown as Skin<CanvasImageSource & Img>, title).draw(s);
    return frame.lines();
  };

  it('names the game on the title screen', () => {
    expect(show(newGame(OPTS), 'Red Square')).toContain('RED SQUARE');
  });

  it('shows the level between the score and the best during the campaign', () => {
    expect(show(startedGame({ level: 12, score: 340, best: 900 }))).toEqual(['SCORE 340 | LEVEL 12 | BEST 900']);
  });

  it('has room for six-digit scores beside the level', () => {
    expect(show(startedGame({ level: 12, score: 999999, best: 999999 }))).toEqual(['SCORE 999999 | LEVEL 12 | BEST 999999']);
  });

  it('shows no level in a single city, which has only one', () => {
    const single = newCityGame({ city: cityWith({ 5: 3 }), rules: getRules(1)!, best: 0, challenge: null });
    expect(show(step(single, { pressed: true }, 0))).toEqual(['SCORE 0 | BEST 0']);
  });
});

describe('renderer.scenery', () => {
  it('paints only sky and ground, never the plane or buildings at the screen edge', () => {
    const frame = recorder();
    const r = createRenderer(frame.ctx, skin as unknown as Skin<CanvasImageSource & Img>, 'Test');
    r.draw(startedGame({ plane: { x: 0, row: 3 } }));
    expect(frame.drawn).toContain('plane');

    const scenery = recorder();
    r.scenery(scenery.ctx);
    expect(scenery.drawn).not.toContain('plane');
    expect(scenery.drawn).not.toContain('block');
    expect(scenery.drawn).toContain('ground');
  });

  it('leaves the ground out when the last frame had none', () => {
    const frame = recorder();
    const r = createRenderer(frame.ctx, skin as unknown as Skin<CanvasImageSource & Img>, 'Test');
    r.draw({ ...startedGame(), phase: 'gameOver' });

    const scenery = recorder();
    r.scenery(scenery.ctx);
    expect(scenery.drawn).not.toContain('ground');
  });
});
