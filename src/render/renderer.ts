import { EXPLOSION_MS, type Damage, type GameState } from '../game/game';
import { displayName } from '../city/code';
import type { City } from '../game/city';
import type { EditorState } from '../editor/editor';
import { CELL_H, CELL_W, COLS, GROUND_ROW, MAX_FLOORS, SCREEN_H, SCREEN_W } from '../game/grid';
import type { ImageLike, Skin } from '../skin/types';

type Img = CanvasImageSource & ImageLike;

/** Draws a GameState onto a 320×200 context using the active skin; `title` names the game on the title screen. Holds no game logic. */
export function createRenderer(ctx: CanvasRenderingContext2D, skin: Skin<Img>, title: string): {
  draw(s: GameState): void;
  drawEditor(e: EditorState, check: 'clearable' | 'too-hard' | 'empty'): void;
  /** The last frame's sky and ground alone, without plane, city, text or blasts: safe to stretch past the picture's edges. */
  scenery(target: CanvasRenderingContext2D): void;
  lineColour: string;
} {
  const { manifest: m } = skin;
  const cw = m.font.charWidth;
  const ch = m.font.charHeight;
  const planeFrameW = skin.plane.width / m.planeFrames;
  let frame = 0;
  let hadGround = false;

  const text = (str: string, x: number, y: number) => {
    [...str.toUpperCase()].forEach((c, i) => {
      const code = c.charCodeAt(0) - 32;
      if (code < 0 || code >= 64) return;
      ctx.drawImage(skin.font, (code % 16) * cw, Math.floor(code / 16) * ch, cw, ch, x + i * cw, y, cw, ch);
    });
  };
  const centred = (str: string, y: number) => text(str, Math.round((SCREEN_W - str.length * cw) / 2), y);

  const background = (c = ctx) => {
    if (c === ctx) hadGround = false;
    c.imageSmoothingEnabled = false;
    c.fillStyle = m.colours.background;
    c.fillRect(0, 0, SCREEN_W, SCREEN_H);
    if (skin.background) c.drawImage(skin.background, 0, 0);
  };

  const ground = (c = ctx) => {
    if (c === ctx) hadGround = true;
    for (let col = 0; col < COLS; col++) c.drawImage(skin.ground, col * CELL_W, GROUND_ROW * CELL_H);
  };

  const city = (cityData: City, damage?: Damage[]) => {
    cityData.heights.forEach((h, c) => {
      for (let k = 0; k < h; k++) {
        ctx.drawImage(skin.blocks[cityData.blocks[c]![k]!]!, c * CELL_W, (GROUND_ROW - 1 - k) * CELL_H);
      }
      const d = damage?.[c] ?? 0;
      if (h === 0 || d === 0) return;
      const x = c * CELL_W;
      const y = (GROUND_ROW - h) * CELL_H;
      if (d === 1 && skin.flames) ctx.drawImage(skin.flames, (Math.floor(frame / 8) % 2) * CELL_W, 0, CELL_W, CELL_H, x, y, CELL_W, CELL_H);
      if (d === 2 && skin.rubble) ctx.drawImage(skin.rubble, x, y);
    });
  };

  const explosions = (s: GameState) => {
    if (!skin.explosion) return;
    const fw = skin.explosion.width / m.explosionFrames;
    const fh = skin.explosion.height;
    for (const e of s.explosions) {
      const f = Math.min(Math.floor((e.ageMs / EXPLOSION_MS) * m.explosionFrames), m.explosionFrames - 1);
      // Bomb blasts sit on a cell; crash blasts on the plane. Centre the frame on that cell.
      const cx = e.x + (e.x % CELL_W === 0 ? CELL_W / 2 : planeFrameW / 2);
      ctx.drawImage(skin.explosion, f * fw, 0, fw, fh, Math.round(cx - fw / 2), Math.round(e.y + CELL_H / 2 - fh / 2), fw, fh);
    }
  };

  const hud = (s: GameState) => {
    text(`SCORE ${s.score}`, 8, 4);
    const best = `BEST ${s.best}`;
    text(best, SCREEN_W - 8 - best.length * cw, 4);
    if (s.mode === 'run') centred(`LEVEL ${s.level}`, 4);
  };

  const isDark = (hex: string) => {
    const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
    const lin = (v: number) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255) < 0.5;
  };
  /** The editor's guide line colour: white on dark skins, black on light ones. */
  const lineColour = isDark(m.colours.background) ? '#FFF' : '#000';

  return {
    lineColour,
    scenery(target) {
      background(target);
      if (hadGround) ground(target);
    },
    drawEditor(e, check) {
      frame++;
      background();
      text('BUILD YOUR CITY', 8, 4);
      const label = check === 'clearable' ? 'CLEARABLE' : check === 'too-hard' ? 'TOO HARD' : '';
      if (label) text(label, SCREEN_W - 8 - label.length * cw, 4);
      ctx.save();
      ctx.strokeStyle = lineColour;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      const y = (GROUND_ROW - MAX_FLOORS) * CELL_H + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(SCREEN_W, y);
      ctx.stroke();
      ctx.restore();
      city(e.city);
      ground();
    },
    draw(s) {
      frame++;
      background();
      if (s.mode === 'single' && s.phase === 'title') {
        city(s.city);
        ground();
        // Keep the text above the 14-floor limit (y 80) so even the tallest city can't cover it.
        if (s.challenge) {
          centred(`CITY BY ${displayName(s.challenge.name)}`, 24);
          centred(`BEAT ${s.challenge.score}`, 40);
        } else {
          centred('TEST YOUR CITY', 32);
        }
        centred('PRESS SPACE OR TAP', 64);
        return;
      }
      if (s.mode === 'single' && s.phase === 'gameOver') {
        centred(s.clearedRow !== null ? `CLEARED ON ROW ${s.clearedRow}` : 'CRASHED', 40);
        centred(`YOU SCORED ${s.score}`, 64);
        if (s.challenge) {
          const n = displayName(s.challenge.name);
          centred(`${n} SCORED ${s.challenge.score}`, 80);
          centred(s.score > s.challenge.score ? 'YOU BEAT IT!' : s.score === s.challenge.score ? 'MATCHED' : 'NOT THIS TIME', 96);
        }
        if (s.newBest) centred('NEW BEST!', 112);
        else centred(`BEST HERE ${s.best}`, 112);
        if (s.timerMs >= s.tuning.gameOverLockMs) centred('PRESS TO RETRY', 136);
        return;
      }
      if (s.phase === 'title') {
        ground();
        centred(title, 56);
        centred('PRESS SPACE OR TAP', 96);
        centred(`BEST ${s.best}`, 120);
        return;
      }
      if (s.phase === 'gameOver') {
        centred('GAME OVER', 48);
        centred(`YOU SCORED ${s.score}`, 72);
        if (s.newBest) centred('NEW BEST!', 88);
        else centred(`BEST ${s.best}`, 88);
        if (s.timerMs >= s.tuning.gameOverLockMs) centred('PRESS TO PLAY', 120);
        return;
      }
      city(s.city, s.damage);
      ground();
      if (s.bomb) ctx.drawImage(skin.bomb, s.bomb.col * CELL_W + (CELL_W - skin.bomb.width) / 2, Math.round(s.bomb.y));
      if (s.phase !== 'crashed') {
        const pf = Math.floor(frame / 6) % m.planeFrames;
        ctx.drawImage(skin.plane, pf * planeFrameW, 0, planeFrameW, CELL_H, Math.round(s.plane.x), s.plane.row * CELL_H, planeFrameW, CELL_H);
      }
      explosions(s);
      hud(s);
    },
  };
}
