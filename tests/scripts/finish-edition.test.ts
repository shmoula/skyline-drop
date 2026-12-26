import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { finishEdition } from '../../scripts/finish-edition';
import type { Edition } from '../../src/edition/edition';

const PUBLIC = join(__dirname, '..', '..', 'public');
const edition: Edition = { id: 'mine', title: 'Kremlin & Co', skin: 'classic', skinSwitch: false, families: ['plain-1'], editor: false };
const manifestIn = (dir: string) => JSON.parse(readFileSync(join(dir, 'manifest.webmanifest'), 'utf8'));

/** A build folder as Vite leaves it: everything in public/ copied in. */
let out: string;
beforeEach(() => {
  out = mkdtempSync(join(tmpdir(), 'edition-'));
  cpSync(PUBLIC, out, { recursive: true });
});
afterEach(() => rmSync(out, { recursive: true, force: true }));

describe('a finished edition', () => {
  it('ships only its own skin', () => {
    finishEdition(out, edition);
    expect(readdirSync(join(out, 'skins'))).toEqual(['classic']);
    expect(readdirSync(join(out, 'skins', 'classic'))).toEqual(readdirSync(join(PUBLIC, 'skins', 'classic')));
  });

  it('ships every skin when they can be switched', () => {
    finishEdition(out, { ...edition, skinSwitch: true });
    expect(readdirSync(join(out, 'skins'))).toEqual(readdirSync(join(PUBLIC, 'skins')));
  });

  it('installs under its own title and keeps the icons', () => {
    finishEdition(out, edition);
    expect(manifestIn(out)).toEqual({ ...manifestIn(PUBLIC), name: 'Kremlin & Co', short_name: 'Kremlin & Co' });
  });
});
