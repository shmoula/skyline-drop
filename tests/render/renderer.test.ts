import { describe, expect, it } from 'vitest';
import { createRenderer } from '../../src/render/renderer';
import type { Skin } from '../../src/skin/types';
import { startedGame } from '../game/helpers';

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

/** A 2D context that only records which skin images were drawn. */
function recorder() {
  const drawn: string[] = [];
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    fillRect() {},
    drawImage(i: Img) {
      drawn.push(i.tag);
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawn };
}

describe('renderer.scenery', () => {
  it('paints only sky and ground, never the plane or buildings at the screen edge', () => {
    const frame = recorder();
    const r = createRenderer(frame.ctx, skin as unknown as Skin<CanvasImageSource & Img>);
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
    const r = createRenderer(frame.ctx, skin as unknown as Skin<CanvasImageSource & Img>);
    r.draw({ ...startedGame(), phase: 'gameOver' });

    const scenery = recorder();
    r.scenery(scenery.ctx);
    expect(scenery.drawn).not.toContain('ground');
  });
});
