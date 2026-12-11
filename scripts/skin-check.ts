/**
 * Checks a skin folder (`public/skins/<skin>/`) on the real files. One message per problem, each naming the file.
 *  - skinProblems: the skin contract (files, sizes, skin.json) and pixel QA. What `npm run skin:qa` gates on.
 *  - shippedSkinProblems: that, plus what a skin shipped with the game must also meet: every block drawn,
 *    flames and rubble present, every image visible on the sky, and the edge rule.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { BLOCKS, blockFile, plainNumber } from '../src/game/blocks';
import { validateSkin } from '../src/skin/validate';
import { checkSkinPixels, hexAt, type RgbaImage } from './skin-pixels';

interface SkinFolder {
  manifest: Record<string, unknown>;
  images: Record<string, RgbaImage>;
}

function readSkinFolder(dir: string): SkinFolder | null {
  const manifestPath = join(dir, 'skin.json');
  if (!existsSync(manifestPath)) return null;
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const images: Record<string, RgbaImage> = {};
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.png'))) images[f] = PNG.sync.read(readFileSync(join(dir, f)));
  return { manifest, images };
}

function contractProblems({ manifest, images }: SkinFolder): string[] {
  const errors = validateSkin(manifest, images);
  const palette: unknown = typeof manifest === 'object' && manifest !== null ? manifest.palette : undefined;
  if (palette === undefined) errors.push('skin.json: add a "palette" list so pixel colours can be checked');
  else if (Array.isArray(palette) && palette.every((c) => typeof c === 'string')) {
    for (const [f, png] of Object.entries(images)) errors.push(...checkSkinPixels(png, f, palette));
  }
  return errors;
}

export function skinProblems(dir: string): string[] {
  const folder = readSkinFolder(dir);
  return folder ? contractProblems(folder) : ['skin.json: missing'];
}

/** Non-plain blocks whose art must keep columns 0 and 15 transparent so neighbouring columns read apart. */
const edgeRuled = (b: (typeof BLOCKS)[number]) =>
  plainNumber(b.family) === null && b.role !== 'plinth' && b.family !== 'fortress' && b.family !== 'kremlin';

export function shippedSkinProblems(dir: string): string[] {
  const folder = readSkinFolder(dir);
  if (!folder) return ['skin.json: missing'];
  const { manifest, images } = folder;
  const problems = contractProblems(folder);

  const expected = BLOCKS.filter((b) => plainNumber(b.family) === null).map((b) => b.id);
  if (JSON.stringify(manifest.blocks ?? []) !== JSON.stringify(expected)) {
    problems.push('skin.json: "blocks" must list every non-plain catalogue id in catalogue order');
  }
  for (const f of [...expected.map(blockFile), 'flames.png', 'rubble.png']) {
    if (!images[f]) problems.push(`${f}: missing`);
  }

  const colours = manifest.colours as { background?: unknown } | undefined;
  const background = String(colours?.background ?? '').toUpperCase();
  for (const [f, png] of Object.entries(images)) {
    if (!hasVisiblePixel(png, background)) problems.push(`${f}: no opaque pixel other than the background colour`);
  }
  for (const b of BLOCKS.filter(edgeRuled)) {
    const png = images[blockFile(b.id)];
    if (png && !edgesTransparent(png)) problems.push(`${blockFile(b.id)}: columns 0 and 15 must be transparent (edge rule)`);
  }
  return problems;
}

function hasVisiblePixel(png: RgbaImage, background: string): boolean {
  for (let i = 0; i < png.width * png.height * 4; i += 4) {
    if (png.data[i + 3] === 255 && hexAt(png.data, i) !== background) return true;
  }
  return false;
}

function edgesTransparent(png: RgbaImage): boolean {
  for (let y = 0; y < png.height; y++) {
    for (const x of [0, png.width - 1]) if (png.data[(y * png.width + x) * 4 + 3] !== 0) return false;
  }
  return true;
}
