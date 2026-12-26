import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { readEdition } from './scripts/editions';
import { finishEdition } from './scripts/finish-edition';
import type { Edition } from './src/edition/edition';

const edition = readEdition(import.meta.dirname, process.env.EDITION || 'full');

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Puts the edition's title into the page and trims the build to what the edition ships. */
function editionPlugin(e: Edition): Plugin {
  let outDir = '';
  return {
    name: 'edition',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    transformIndexHtml: (html) => html.replaceAll('%TITLE%', () => escapeHtml(e.title)),
    writeBundle: () => finishEdition(outDir, e),
  };
}

export default defineConfig({
  base: './',
  define: { __EDITION__: JSON.stringify(edition) },
  plugins: [editionPlugin(edition)],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
