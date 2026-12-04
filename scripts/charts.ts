/**
 * Which charts build a skin. A skin's art folder may hold `build.json`:
 *   { "extends": "<base>", "overridesOnly": true }
 * The base skin's charts come first, then the skin's own charts replace
 * same-name ones. `overridesOnly` makes a chart that overrides nothing an error
 * (catches typos in override names).
 */
const ALLOWED_KEYS = ['extends', 'overridesOnly'];

const chartNames = (names: string[]) => names.filter((f) => f.endsWith('.chart'));

/** Chart name (no `.chart`) → path it is read from. */
export function collectCharts(
  artRoot: string,
  skin: string,
  readDir: (dir: string) => string[],
  exists: (path: string) => boolean,
  readFile: (path: string) => string,
): Map<string, string> {
  const dir = `${artRoot}/${skin}`;
  const charts = new Map<string, string>();
  const own = chartNames(readDir(dir)).sort();
  const buildPath = `${dir}/build.json`;
  if (!exists(buildPath)) {
    for (const f of own) charts.set(f.slice(0, -'.chart'.length), `${dir}/${f}`);
    return charts;
  }

  const build: unknown = JSON.parse(readFile(buildPath));
  if (typeof build !== 'object' || build === null || Array.isArray(build)) throw new Error('build.json: must be an object');
  for (const key of Object.keys(build)) {
    if (!ALLOWED_KEYS.includes(key)) throw new Error(`build.json: unknown key "${key}" (allowed: ${ALLOWED_KEYS.join(', ')})`);
  }
  const { extends: base, overridesOnly } = build as { extends?: unknown; overridesOnly?: unknown };
  if (base !== undefined) {
    if (typeof base !== 'string') throw new Error('build.json: "extends" must be a skin name');
    const baseDir = `${artRoot}/${base}`;
    if (!exists(baseDir)) throw new Error(`build.json: base skin "${base}" has no art folder`);
    for (const f of chartNames(readDir(baseDir)).sort()) charts.set(f.slice(0, -'.chart'.length), `${baseDir}/${f}`);
    if (overridesOnly === true) {
      for (const f of own) if (!charts.has(f.slice(0, -'.chart'.length))) throw new Error(`${f}: overrides nothing in "${base}"`);
    }
  }
  for (const f of own) charts.set(f.slice(0, -'.chart'.length), `${dir}/${f}`);
  return charts;
}
