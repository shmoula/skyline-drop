import { describe, expect, it } from 'vitest';
import { collectCharts } from '../../scripts/charts';

/** Fake file system: path → content (a directory exists when some file lives under it). */
function fakeFs(files: Record<string, string>) {
  const paths = Object.keys(files);
  return {
    readDir: (dir: string) => [...new Set(paths.filter((p) => p.startsWith(`${dir}/`)).map((p) => p.slice(dir.length + 1).split('/')[0]!))],
    exists: (p: string) => paths.includes(p) || paths.some((f) => f.startsWith(`${p}/`)),
    readFile: (p: string) => files[p]!,
  };
}
const run = (files: Record<string, string>, skin = 'knit') => {
  const fs = fakeFs(files);
  return collectCharts('art', skin, fs.readDir, fs.exists, fs.readFile);
};

describe('collectCharts', () => {
  it('without build.json returns only the skin own charts', () => {
    const charts = run({ 'art/classic/plane.chart': '', 'art/classic/legend.json': '{}', 'art/classic/STYLE.md': '' }, 'classic');
    expect([...charts]).toEqual([['plane', 'art/classic/plane.chart']]);
  });

  it('with extends takes base charts, own charts replace same-name ones', () => {
    const charts = run({
      'art/classic/plane.chart': '',
      'art/classic/bomb.chart': '',
      'art/knit/build.json': '{"extends":"classic"}',
      'art/knit/legend.json': '{}',
      'art/knit/plane.chart': '',
      'art/knit/extra.chart': '',
    });
    expect(charts.get('plane')).toBe('art/knit/plane.chart');
    expect(charts.get('bomb')).toBe('art/classic/bomb.chart');
    expect(charts.get('extra')).toBe('art/knit/extra.chart');
    expect(charts.size).toBe(3);
  });

  it('throws when the base skin has no art folder', () => {
    expect(() => run({ 'art/knit/build.json': '{"extends":"nope"}', 'art/knit/plane.chart': '' })).toThrow(
      'build.json: base skin "nope" has no art folder',
    );
  });

  it('throws on an unknown build.json key', () => {
    expect(() => run({ 'art/classic/plane.chart': '', 'art/knit/build.json': '{"extends":"classic","extend":"x"}' })).toThrow(/extend/);
  });

  it('with overridesOnly throws on an override that matches no base chart', () => {
    const files = {
      'art/classic/plane.chart': '',
      'art/knit/build.json': '{"extends":"classic","overridesOnly":true}',
      'art/knit/plane.chart': '',
      'art/knit/plnae.chart': '',
    };
    expect(() => run(files)).toThrow('plnae.chart: overrides nothing in "classic"');
  });

  it('without overridesOnly allows new charts', () => {
    expect(() => run({ 'art/classic/plane.chart': '', 'art/knit/build.json': '{"extends":"classic"}', 'art/knit/new.chart': '' })).not.toThrow();
  });
});
