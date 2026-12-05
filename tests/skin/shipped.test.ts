import { describe, expect, it } from 'vitest';
import { shippedSkinProblems } from './shipped';

describe('shipped skins', () => {
  it.each(['classic'])('%s is complete and passes every check', (skin) => {
    expect(shippedSkinProblems(skin)).toEqual([]);
  });
});
