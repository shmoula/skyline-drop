import { existsSync, readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';

const pub = (f: string) => new URL(`../../public/${f}`, import.meta.url);

describe('web app manifest', () => {
  const m = JSON.parse(readFileSync(pub('manifest.webmanifest'), 'utf8'));

  it('opens as a fullscreen app at the game, free to rotate for the portrait editor', () => {
    expect(m).toMatchObject({
      display: 'fullscreen',
      orientation: 'any',
      start_url: './',
      scope: './',
      background_color: '#000000',
    });
  });

  it('lists a 192 and a 512 icon whose files exist at those sizes', () => {
    const icons: { src: string; sizes: string }[] = m.icons;
    expect(icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: 'apple-touch-icon.png', sizes: '192x192' }),
        expect.objectContaining({ src: 'icon-512.png', sizes: '512x512' }),
      ]),
    );
    for (const icon of icons) {
      expect(existsSync(pub(icon.src))).toBe(true);
      const png = PNG.sync.read(readFileSync(pub(icon.src)));
      expect(`${png.width}x${png.height}`).toBe(icon.sizes);
    }
  });
});
