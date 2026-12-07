import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { BLOCKS, blockFile, plainNumber } from '../../src/game/blocks';
import { validateSkin } from '../../src/skin/validate';
import { checkSkinPixels } from '../../scripts/skin-pixels';

const ROOT = join(__dirname, '..', '..', 'public', 'skins');

describe('shipped skins', () => {
  it.each(['classic', 'knit'])('%s is complete and passes every check', (skin) => {
    expect(shippedSkinProblems(skin)).toEqual([]);
  });
});

/**
 * Checks a shipped skin folder (`public/skins/<skin>/`) on the real files:
 * block list, required files, the skin contract, pixel QA, visibility and the edge rule.
 * Returns one message per problem, each naming the file; [] when the skin is complete.
 */
function shippedSkinProblems(skin: string): string[] {
  const dir = join(ROOT, skin);
  const manifestPath = join(dir, 'skin.json');
  if (!existsSync(manifestPath)) return [`${skin}/skin.json: missing`];
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const problems: string[] = [];

  const expected = BLOCKS.filter((b) => plainNumber(b.family) === null).map((b) => b.id);
  if (JSON.stringify(manifest.blocks ?? []) !== JSON.stringify(expected)) {
    problems.push(`${skin}/skin.json: "blocks" must list every non-plain catalogue id in catalogue order`);
  }

  const images: Record<string, PNG> = {};
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.png'))) images[f] = PNG.sync.read(readFileSync(join(dir, f)));

  for (const f of [...expected.map(blockFile), 'flames.png', 'rubble.png']) {
    if (!images[f]) problems.push(`${skin}/${f}: missing`);
  }

  problems.push(...validateSkin(manifest, images).map((e) => `${skin}/${e}`));

  const palette: string[] = Array.isArray(manifest.palette) ? manifest.palette : [];
  const background = String(manifest.colours?.background ?? '').toUpperCase();
  for (const [f, png] of Object.entries(images)) {
    problems.push(...checkSkinPixels(png, f, palette).map((e) => `${skin}/${e}`));
    if (!hasVisiblePixel(png, background)) problems.push(`${skin}/${f}: no opaque pixel other than the background colour`);
  }

  for (const b of BLOCKS) {
    if (plainNumber(b.family) !== null || b.role === 'plinth' || b.family === 'fortress' || b.family === 'kremlin') continue;
    const f = blockFile(b.id);
    const png = images[f];
    if (png && !edgesTransparent(png)) problems.push(`${skin}/${f}: columns 0 and 15 must be transparent (edge rule)`);
  }
  return problems;
}

function hasVisiblePixel(png: PNG, background: string): boolean {
  for (let i = 0; i < png.width * png.height * 4; i += 4) {
    if (png.data[i + 3] !== 255) continue;
    const hex = `#${[0, 1, 2].map((k) => png.data[i + k]!.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    if (hex !== background) return true;
  }
  return false;
}

function edgesTransparent(png: PNG): boolean {
  for (let y = 0; y < png.height; y++) {
    for (const x of [0, png.width - 1]) if (png.data[(y * png.width + x) * 4 + 3] !== 0) return false;
  }
  return true;
}
