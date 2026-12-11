import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { shippedSkinProblems } from '../../scripts/skin-check';

const ROOT = join(__dirname, '..', '..', 'public', 'skins');

describe('shipped skins', () => {
  it.each(['classic', 'knit'])('%s is complete and passes every check', (skin) => {
    expect(shippedSkinProblems(join(ROOT, skin))).toEqual([]);
  });
});
