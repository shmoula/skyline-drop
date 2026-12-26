/**
 * Build one edition, ready to upload.
 *   npm run build:edition -- <id>
 * Checks its skins, builds `releases/<id>/` and packs it as `releases/skyline-drop-<id>.zip`.
 */
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { build } from 'vite';
import { readEdition, skinNames } from './editions';
import { skinProblems } from './skin-check';

const root = join(import.meta.dirname, '..');

async function main(id: string): Promise<void> {
  const edition = readEdition(root, id);
  const problems = (edition.skinSwitch ? skinNames(root) : [edition.skin]).flatMap((skin) =>
    skinProblems(join(root, 'public', 'skins', skin)).map((p) => `${skin}/${p}`),
  );
  if (problems.length > 0) throw new Error(problems.join('\n'));

  process.env.EDITION = id; // read by vite.config.ts
  const outDir = join(root, 'releases', id);
  await build({ root, build: { outDir, emptyOutDir: true } });

  // zip adds to an existing archive, which would keep files from an older build.
  const zip = join(root, 'releases', `skyline-drop-${id}.zip`);
  rmSync(zip, { force: true });
  execFileSync('zip', ['-qr', zip, '.', '-x', '*.DS_Store'], { cwd: outDir });
  console.log(`✓ ${edition.title} (${id}): ${relative(process.cwd(), zip)}`);
}

const id = process.argv[2];
if (!id) {
  console.error('usage: npm run build:edition -- <edition>');
  process.exit(2);
}
main(id).catch((e: unknown) => {
  console.error(`✗ ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
