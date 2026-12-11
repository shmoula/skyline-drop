import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { shippedSkinProblems, skinProblems } from '../../scripts/skin-check';
import { parseHex } from '../../scripts/skin-pixels';

const CLASSIC = join(__dirname, '..', '..', 'public', 'skins', 'classic');

/** A copy of the classic skin to break. */
const classicCopy = () => {
  const dir = mkdtempSync(join(tmpdir(), 'skin-check-'));
  cpSync(CLASSIC, dir, { recursive: true });
  return dir;
};

/** A 16×8 tile fully painted in one palette colour (so it breaks the edge rule but nothing else). */
const solidTile = (dir: string) => {
  const [first] = JSON.parse(readFileSync(join(dir, 'skin.json'), 'utf8')).palette as string[];
  const png = new PNG({ width: 16, height: 8 });
  for (let i = 0; i < 16 * 8; i++) png.data.set([...parseHex(first!), 255], i * 4);
  return PNG.sync.write(png);
};

describe('skin checks', () => {
  it('report a folder without skin.json', () => {
    expect(skinProblems(join(tmpdir(), 'no-such-skin'))).toEqual(['skin.json: missing']);
  });

  it('let any skin leave a block out, but not a shipped one', () => {
    const dir = classicCopy();
    try {
      rmSync(join(dir, 'block-tower-clock.png'));
      const manifest = JSON.parse(readFileSync(join(dir, 'skin.json'), 'utf8'));
      manifest.blocks = manifest.blocks.filter((id: string) => id !== 'tower.clock');
      writeFileSync(join(dir, 'skin.json'), JSON.stringify(manifest));
      expect(skinProblems(dir)).toEqual([]);
      expect(shippedSkinProblems(dir)).toEqual([
        'skin.json: "blocks" must list every non-plain catalogue id in catalogue order',
        'block-tower-clock.png: missing',
      ]);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it('hold shipped blocks to the edge rule, except plinths and wall families', () => {
    const dir = classicCopy();
    try {
      writeFileSync(join(dir, 'block-tower-wall.png'), solidTile(dir));
      writeFileSync(join(dir, 'block-tower-plinth.png'), solidTile(dir));
      writeFileSync(join(dir, 'block-fortress-wall.png'), solidTile(dir));
      expect(skinProblems(dir)).toEqual([]);
      expect(shippedSkinProblems(dir)).toEqual(['block-tower-wall.png: columns 0 and 15 must be transparent (edge rule)']);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});
