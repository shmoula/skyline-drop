/** Reads the edition files in `editions/` from disk. Used by the Vite config and the edition build. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEdition, type Edition } from '../src/edition/edition';

/** The checked edition `id` of the project at `root`. Throws a readable Error if it doesn't exist or is wrong. */
export function readEdition(root: string, id: string): Edition {
  const dir = join(root, 'editions');
  const known = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -'.json'.length)).sort();
  if (!known.includes(id)) throw new Error(`There is no edition "${id}". Editions: ${known.join(', ')}`);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8'));
  } catch (e) {
    throw new Error(`editions/${id}.json: ${(e as Error).message}`);
  }
  return parseEdition(id, raw, skinNames(root));
}

/** The skins in the project, by folder name. */
export function skinNames(root: string): string[] {
  const dir = join(root, 'public', 'skins');
  return readdirSync(dir).filter((name) => existsSync(join(dir, name, 'skin.json'))).sort();
}
