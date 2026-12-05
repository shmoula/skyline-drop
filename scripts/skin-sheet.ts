/**
 * Contact sheet of a skin, for eyeballing art.
 *   npm run skin:sheet -- <skin> <out.png>
 * Writes the sheet at 4× scale.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { BLOCKS, type BlockDef } from '../src/game/blocks';
import { loadSkin } from '../src/skin/load';
import type { Skin } from '../src/skin/types';
import { parseHex, type RgbaImage } from './skin-pixels';

/** RGB of a `#RGB` or `#RRGGBB` background colour; anything else is an error, not a wrong colour. */
export function backgroundRgb(colour: string): [number, number, number] {
  if (/^#[0-9a-fA-F]{6}$/.test(colour)) return parseHex(colour);
  if (/^#[0-9a-fA-F]{3}$/.test(colour)) return parseHex(`#${[...colour.slice(1)].map((c) => c + c).join('')}`);
  throw new Error(`skin.json: "colours.background" ${JSON.stringify(colour)} must be #RGB or #RRGGBB for skin:sheet`);
}

const GAP = 2;

/** Copy `src` (or one frame of it) onto `dst` at (dx, dy), skipping transparent pixels. */
function blit(dst: RgbaImage, src: RgbaImage, dx: number, dy: number, srcX = 0, w = src.width - srcX): void {
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < w; x++) {
      const s = (y * src.width + srcX + x) * 4;
      if (src.data[s + 3] === 0) continue;
      dst.data.set(src.data.subarray(s, s + 4), ((dy + y) * dst.width + dx + x) * 4);
    }
  }
}

/** A cell of the sheet: `w` columns of `img` from `srcX` (one frame), drawn over `under` if given. */
interface Cell {
  img: RgbaImage;
  srcX: number;
  w: number;
  under?: RgbaImage;
}
const cellOf = (img: RgbaImage, srcX = 0, w = img.width, under?: RgbaImage): Cell => ({ img, srcX, w, under });

/**
 * Lay out a skin as a sheet: one row per family in catalogue order (plain
 * families too), tiles left to right. A last row shows flames frame 0, flames
 * frame 1, rubble over the first catalogue tile (so the bite reads against a
 * tile), then explosion frame 0; a missing image leaves its cell out. All cells
 * are 2 px apart, rows 2 px apart, on the skin's background colour, scaled by `scale`.
 */
export function composeSheet(skin: Skin<RgbaImage>, catalogue: readonly BlockDef[], scale: number): RgbaImage {
  const rows: Cell[][] = [];
  catalogue.forEach((b, i) => {
    const cell = cellOf(skin.blocks[i]!);
    const last = rows[rows.length - 1];
    if (last && catalogue[i - 1]!.family === b.family) last.push(cell);
    else rows.push([cell]);
  });
  const extras: Cell[] = [];
  const { flames, rubble, explosion } = skin;
  if (flames) extras.push(cellOf(flames, 0, flames.width / 2), cellOf(flames, flames.width / 2, flames.width / 2));
  if (rubble) extras.push(cellOf(rubble, 0, rubble.width, skin.blocks[0]));
  if (explosion) extras.push(cellOf(explosion, 0, explosion.width / skin.manifest.explosionFrames));
  if (extras.length > 0) rows.push(extras);

  const rowW = (r: Cell[]) => r.reduce((n, c) => n + c.w, 0) + GAP * (r.length - 1);
  const rowH = (r: Cell[]) => Math.max(...r.map((c) => c.img.height));
  const w = Math.max(...rows.map(rowW));
  const h = rows.reduce((n, r) => n + rowH(r), 0) + GAP * (rows.length - 1);

  const flat: RgbaImage = { width: w, height: h, data: new Uint8Array(w * h * 4) };
  const [br, bg, bb] = backgroundRgb(skin.manifest.colours.background);
  for (let i = 0; i < w * h; i++) flat.data.set([br, bg, bb, 255], i * 4);
  let y = 0;
  for (const r of rows) {
    let x = 0;
    for (const c of r) {
      if (c.under) blit(flat, c.under, x, y);
      blit(flat, c.img, x, y, c.srcX, c.w);
      x += c.w + GAP;
    }
    y += rowH(r) + GAP;
  }

  const out: RgbaImage = { width: w * scale, height: h * scale, data: new Uint8Array(w * h * scale * scale * 4) };
  for (let oy = 0; oy < out.height; oy++) {
    for (let ox = 0; ox < out.width; ox++) {
      const s = (Math.floor(oy / scale) * w + Math.floor(ox / scale)) * 4;
      out.data.set(flat.data.subarray(s, s + 4), (oy * out.width + ox) * 4);
    }
  }
  return out;
}

async function main(): Promise<void> {
  const [skinName, outPath] = process.argv.slice(2);
  if (!skinName || !/^[a-z0-9-]+$/.test(skinName) || !outPath) {
    console.error('usage: npm run skin:sheet -- <skin-name> <out.png>');
    process.exit(2);
  }
  const dir = join('public', 'skins', skinName);
  const skin = await loadSkin<RgbaImage>(
    `${dir}/`,
    async (url) => {
      const png = PNG.sync.read(readFileSync(url));
      return { width: png.width, height: png.height, data: new Uint8Array(png.data) };
    },
    async (url) => JSON.parse(readFileSync(url, 'utf8')),
  );
  const sheet = composeSheet(skin, BLOCKS, 4);
  const png = new PNG({ width: sheet.width, height: sheet.height });
  png.data = Buffer.from(sheet.data);
  writeFileSync(outPath, PNG.sync.write(png));
  console.log(`${outPath}  ${sheet.width}×${sheet.height}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
