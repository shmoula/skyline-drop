/**
 * Which charts build a skin. A skin's art folder may hold `build.json`:
 *   { "extends": "<base>" }
 * The base skin's charts come first, then the skin's own charts replace
 * same-name ones. A chart that overrides nothing is an error (catches typos
 * in override names). A base may not itself extend another skin.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const ALLOWED_KEYS = ['extends'];

/** Chart name (no `.chart`) → file name, sorted. */
const chartsIn = (dir: string): [string, string][] =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.chart'))
    .sort()
    .map((f) => [f.slice(0, -'.chart'.length), `${dir}/${f}`]);

/** Chart name (no `.chart`) → path it is read from. */
export function collectCharts(artRoot: string, skin: string): Map<string, string> {
  const dir = `${artRoot}/${skin}`;
  const buildPath = `${dir}/build.json`;
  const build: unknown = existsSync(buildPath) ? JSON.parse(readFileSync(buildPath, 'utf8')) : {};
  if (typeof build !== 'object' || build === null || Array.isArray(build)) throw new Error('build.json: must be an object');
  for (const key of Object.keys(build)) {
    if (!ALLOWED_KEYS.includes(key)) throw new Error(`build.json: unknown key "${key}" (allowed: ${ALLOWED_KEYS.join(', ')})`);
  }

  const charts = new Map<string, string>();
  const own = chartsIn(dir);
  const { extends: base } = build as { extends?: unknown };
  if (base !== undefined) {
    if (typeof base !== 'string') throw new Error('build.json: "extends" must be a skin name');
    const baseDir = `${artRoot}/${base}`;
    if (!existsSync(baseDir)) throw new Error(`build.json: base skin "${base}" has no art folder`);
    if (existsSync(`${baseDir}/build.json`)) throw new Error(`build.json: base skin "${base}" has its own build.json; extends does not chain`);
    for (const [name, path] of chartsIn(baseDir)) charts.set(name, path);
    for (const [name] of own) if (!charts.has(name)) throw new Error(`${name}.chart: overrides nothing in "${base}"`);
  }
  for (const [name, path] of own) charts.set(name, path);
  return charts;
}
