import { BLOCKS, blockFile } from '../game/blocks';
import type { BlockDef } from '../game/blocks';
import type { ImageLike, SkinManifest } from './types';

/**
 * One image per catalogue index (always full length).
 * Plain blocks come from building-<n> files (n beyond buildingTypes uses building 1);
 * other blocks use their own listed image, else the family wall if listed, else building-1 floor.
 */
export function resolveBlockImages<I extends ImageLike>(
  m: SkinManifest,
  loaded: Record<string, I | undefined>,
  catalogue: readonly BlockDef[] = BLOCKS,
): I[] {
  const listed = new Set(m.blocks ?? []);
  const own = (id: string): I | undefined => (listed.has(id) ? loaded[blockFile(id)] : undefined);
  const fallback = loaded['building-1-floor.png']!;
  return catalogue.map((def) => {
    const plain = /^plain-(\d+)$/.exec(def.family);
    if (plain) {
      const n = Number(plain[1]) <= m.buildingTypes ? Number(plain[1]) : 1;
      const file = def.role === 'cap' ? `building-${n}-roof.png` : `building-${n}-floor.png`;
      return loaded[file] ?? fallback;
    }
    return own(def.id) ?? own(`${def.family}.wall`) ?? fallback;
  });
}
