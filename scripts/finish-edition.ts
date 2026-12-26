import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Edition } from '../src/edition/edition';

/** Turn a build folder holding all of public/ into this edition's: only its skins, and its title as the app name. */
export function finishEdition(outDir: string, e: Edition): void {
  if (!e.skinSwitch) {
    const skins = join(outDir, 'skins');
    for (const name of readdirSync(skins)) {
      if (name !== e.skin) rmSync(join(skins, name), { recursive: true });
    }
  }
  const path = join(outDir, 'manifest.webmanifest');
  const manifest = JSON.parse(readFileSync(path, 'utf8'));
  writeFileSync(path, `${JSON.stringify({ ...manifest, name: e.title, short_name: e.title }, null, 2)}\n`);
}
