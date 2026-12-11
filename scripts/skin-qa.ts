/**
 * Art QA gate for a skin folder.
 *   npm run skin:qa -- <skin>
 * Checks the skin contract (files, sizes, skin.json) and every PNG's pixels
 * (palette only, alpha 0 or 255). Exits 1 on any problem.
 */
import { join } from 'node:path';
import { skinProblems } from './skin-check';

const skin = process.argv[2];
if (!skin || !/^[a-z0-9-]+$/.test(skin)) {
  console.error('usage: npm run skin:qa -- <skin-name>');
  process.exit(2);
}
const errors = skinProblems(join('public', 'skins', skin));
if (errors.length > 0) {
  for (const e of errors) console.error(`✗ ${e}`);
  process.exit(1);
}
console.log(`✓ ${skin}: passes size, palette and alpha checks`);
