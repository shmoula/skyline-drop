import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { collectCharts } from '../../scripts/charts';

/** Writes `files` (path under `art/` → content) to a fresh temp folder and collects; paths come back relative to it. */
const run = (files: Record<string, string>, skin = 'knit') => {
  const root = mkdtempSync(join(tmpdir(), 'charts-'));
  for (const [p, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), content);
  }
  const charts = collectCharts(`${root}/art`, skin);
  return new Map([...charts].map(([name, path]) => [name, path.slice(root.length + 1)]));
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
    });
    expect(charts.get('plane')).toBe('art/knit/plane.chart');
    expect(charts.get('bomb')).toBe('art/classic/bomb.chart');
    expect(charts.size).toBe(2);
  });

  it('throws when the base skin has no art folder', () => {
    expect(() => run({ 'art/knit/build.json': '{"extends":"nope"}', 'art/knit/plane.chart': '' })).toThrow(
      'build.json: base skin "nope" has no art folder',
    );
  });

  it('throws on an unknown build.json key', () => {
    expect(() => run({ 'art/classic/plane.chart': '', 'art/knit/build.json': '{"extends":"classic","extend":"x"}' })).toThrow(/extend/);
  });

  it('throws on an override that matches no base chart', () => {
    const files = {
      'art/classic/plane.chart': '',
      'art/knit/build.json': '{"extends":"classic"}',
      'art/knit/plane.chart': '',
      'art/knit/plnae.chart': '',
    };
    expect(() => run(files)).toThrow('plnae.chart: overrides nothing in "classic"');
  });

  it('throws when the base skin itself extends another skin', () => {
    const files = {
      'art/classic/plane.chart': '',
      'art/knit/build.json': '{"extends":"classic"}',
      'art/wool/build.json': '{"extends":"knit"}',
      'art/wool/plane.chart': '',
    };
    expect(() => run(files, 'wool')).toThrow('build.json: base skin "knit" has its own build.json; extends does not chain');
  });
});
