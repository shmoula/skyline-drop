import { CELL_H, CELL_W, COLS, ROWS, SCREEN_H, SCREEN_W } from '../game/grid';

/** Side of the magnified square, in game px. */
export const LOUPE_SRC = 48;
export const LOUPE_ZOOM = 3;
/** Gap between the finger and the loupe's nearest edge, in CSS px. */
const FINGER_GAP = 24;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** Top-left of the source square: centred on the cell, kept inside the 320×200 picture. */
export function loupeSource(col: number, row: number): { sx: number; sy: number } {
  const half = LOUPE_SRC / 2;
  return {
    sx: clamp(col * CELL_W + CELL_W / 2 - half, 0, SCREEN_W - LOUPE_SRC),
    sy: clamp(row * CELL_H + CELL_H / 2 - half, 0, SCREEN_H - LOUPE_SRC),
  };
}

/** Where the loupe goes: centred above the finger, below it when there's no room, always inside the window. */
export function loupePlacement(
  fingerX: number,
  fingerY: number,
  size: number,
  winW: number,
  winH: number,
): { left: number; top: number } {
  const above = fingerY - FINGER_GAP - size;
  const top = above >= 0 ? above : fingerY + FINGER_GAP;
  return {
    left: clamp(fingerX - size / 2, 0, winW - size),
    top: clamp(top, 0, winH - size),
  };
}

/** Draws the loupe into its own canvas: the picture around a cell, magnified, with that cell outlined. */
export function createLoupe(el: HTMLCanvasElement, lineColour: string) {
  const size = LOUPE_SRC * LOUPE_ZOOM;
  el.width = size;
  el.height = size;
  Object.assign(el.style, { width: `${size}px`, height: `${size}px` });
  const ctx = el.getContext('2d')!;

  return {
    /** Show the loupe for the cell under the finger; off-grid cells are clamped to the nearest one. */
    draw(source: CanvasImageSource, col: number, row: number, fingerX: number, fingerY: number) {
      const c = clamp(col, 0, COLS - 1);
      const r = clamp(row, 0, ROWS - 1);
      const { sx, sy } = loupeSource(c, r);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(source, sx, sy, LOUPE_SRC, LOUPE_SRC, 0, 0, size, size);
      ctx.strokeStyle = lineColour;
      ctx.lineWidth = 1;
      // Half-pixel inset keeps the 1 px frame crisp and inside the cell.
      ctx.strokeRect(
        (c * CELL_W - sx) * LOUPE_ZOOM + 0.5,
        (r * CELL_H - sy) * LOUPE_ZOOM + 0.5,
        CELL_W * LOUPE_ZOOM - 1,
        CELL_H * LOUPE_ZOOM - 1,
      );
      const { left, top } = loupePlacement(fingerX, fingerY, size, window.innerWidth, window.innerHeight);
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
      el.hidden = false;
    },
    hide() {
      el.hidden = true;
    },
  };
}
