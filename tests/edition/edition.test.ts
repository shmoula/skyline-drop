import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { editionBestKey, editionRoute, editionSkin, parseEdition } from '../../src/edition/edition';

const SKINS = ['classic', 'knit'];
const shipped = (id: string) =>
  parseEdition(id, JSON.parse(readFileSync(new URL(`../../editions/${id}.json`, import.meta.url), 'utf8')), SKINS);

describe('shipped editions', () => {
  it('classic has only the plain buildings', () => {
    expect(shipped('classic').families).toEqual(['plain-1', 'plain-2', 'plain-3']);
  });

  it('full has every building family', () => {
    expect(shipped('full').families).toEqual([
      'plain-1', 'plain-2', 'plain-3', 'tower', 'cathedral', 'refinery',
      'plant', 'datacenter', 'fortress', 'kremlin', 'spasskaya', 'basil',
    ]);
  });
});

const VALID = { title: 'My City', skin: 'knit', skinSwitch: false, buildings: ['basil', 'kremlin', 'spasskaya'], editor: false };
const parse = (over: Record<string, unknown> = {}) => parseEdition('mine', { ...VALID, ...over }, SKINS);

describe('an edition file', () => {
  it('may list buildings in any order', () => {
    expect(parse().families).toEqual(['kremlin', 'spasskaya', 'basil']);
  });

  it.each([
    ['an unknown setting', { colour: 'red' }, 'colour'],
    ['an unknown skin', { skin: 'nope' }, 'nope'],
    ['an unknown building family', { buildings: ['castle'] }, 'castle'],
    ['no buildings', { buildings: [] }, 'buildings'],
    ['buildings that are not a list', { buildings: 'some' }, 'buildings'],
    ['an empty title', { title: '  ' }, 'title'],
    ['a title too long for the screen', { title: 'A'.repeat(41) }, 'title'],
    ['a title the game font cannot draw', { title: 'Skyline ☂' }, '☂'],
    ['a missing setting', { editor: undefined }, 'editor'],
    ['a switch that is not true or false', { skinSwitch: 'yes' }, 'skinSwitch'],
  ])('is refused for %s, naming the file and the culprit', (_, over, culprit) => {
    expect(() => parse(over)).toThrow(/^editions\/mine\.json: /);
    expect(() => parse(over)).toThrow(culprit);
  });

  it.each(SKINS)('takes exactly the title characters that the %s font draws', (skin) => {
    const font = PNG.sync.read(readFileSync(new URL(`../../public/skins/${skin}/font.png`, import.meta.url)));
    const drawn = (code: number) => {
      const [left, top] = [((code - 32) % 16) * 8, Math.floor((code - 32) / 16) * 8];
      for (let y = top; y < top + 8; y++) {
        for (let x = left; x < left + 8; x++) if (font.data[(y * font.width + x) * 4 + 3] !== 0) return true;
      }
      return false;
    };
    const accepted = (char: string) => {
      try {
        return parse({ title: `A${char}A` }).title === `A${char}A`;
      } catch {
        return false;
      }
    };
    const chars = Array.from({ length: 64 }, (_, i) => String.fromCharCode(32 + i));
    expect(chars.filter(accepted).join('')).toBe(chars.filter((c) => c === ' ' || drawn(c.charCodeAt(0))).join(''));
  });

  it('is refused when it is not an object', () => {
    for (const raw of [null, 'classic', []]) expect(() => parseEdition('mine', raw, SKINS)).toThrow(/^editions\/mine\.json: /);
  });

  it('reports every mistake at once, one per line', () => {
    let message = '';
    try {
      parse({ skin: 'nope', editor: 1 });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message.split('\n')).toHaveLength(2);
    expect(message).toContain('nope');
    expect(message).toContain('editor');
  });
});

describe('what an edition allows', () => {
  const classic = shipped('classic');
  const full = shipped('full');

  it('opens the skin in the address only when skins can be switched', () => {
    expect(editionSkin(full, '?skin=knit')).toBe('knit');
    expect(editionSkin(classic, '?skin=knit')).toBe('classic');
  });

  it('opens its own skin when the address names none, or not a plain folder name', () => {
    expect(editionSkin(full, '')).toBe('classic');
    expect(editionSkin(full, '?skin=../x')).toBe('classic');
  });

  it('opens the normal game for editor and city links when it has no editor', () => {
    expect(editionRoute(classic, '#edit')).toEqual({ kind: 'normal' });
    expect(editionRoute(classic, '#c=1B')).toEqual({ kind: 'normal' });
    expect(editionRoute(full, '#edit')).toEqual({ kind: 'edit' });
    expect(editionRoute(full, '#c=1B')).toEqual({ kind: 'play', code: '1B' });
  });

  it('keeps its own best score, and full keeps the one players already have', () => {
    expect(editionBestKey(full)).toBe('skylinedrop.best');
    expect(editionBestKey(classic)).toBe('skylinedrop.classic.best');
  });
});
