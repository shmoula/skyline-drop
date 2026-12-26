import { defineConfig } from 'vitest/config';
import { readEdition } from './scripts/editions';

const edition = readEdition(import.meta.dirname, process.env.EDITION || 'full');

export default defineConfig({
  base: './',
  define: { __EDITION__: JSON.stringify(edition) },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
