/**
 * The block catalogue. APPEND-ONLY: a block's index is its share-code value forever,
 * so never reorder or remove entries. At most MAX_BLOCKS.
 * Ids are `<family>.<name>` (lower-case [a-z0-9-]); the image is `block-<family>-<name>.png`.
 */
export type Role = 'plinth' | 'wall' | 'feature' | 'cap';

export interface BlockDef {
  readonly id: string;
  readonly family: string;
  readonly role: Role;
}

export const MAX_BLOCKS = 48;

function def(id: string, role: Role): BlockDef {
  return Object.freeze({ id, family: id.split('.')[0]!, role });
}

export const BLOCKS: readonly BlockDef[] = Object.freeze([
  def('plain-1.wall', 'wall'),
  def('plain-1.cap', 'cap'),
  def('plain-2.wall', 'wall'),
  def('plain-2.cap', 'cap'),
  def('plain-3.wall', 'wall'),
  def('plain-3.cap', 'cap'),
  def('tower.plinth', 'plinth'),
  def('tower.wall', 'wall'),
  def('tower.clock', 'feature'),
  def('tower.belfry', 'feature'),
  def('tower.spire-base', 'feature'),
  def('tower.spire', 'cap'),
  def('cathedral.plinth', 'plinth'),
  def('cathedral.wall', 'wall'),
  def('cathedral.drum', 'feature'),
  def('cathedral.dome-base', 'feature'),
  def('cathedral.dome', 'cap'),
  def('refinery.plinth', 'plinth'),
  def('refinery.wall', 'wall'),
  def('refinery.tank', 'feature'),
  def('refinery.stack', 'feature'),
  def('refinery.flare', 'cap'),
  def('plant.plinth', 'plinth'),
  def('plant.wall', 'wall'),
  def('plant.tank', 'feature'),
  def('plant.chimney', 'feature'),
  def('plant.smoke', 'cap'),
  def('datacenter.plinth', 'plinth'),
  def('datacenter.wall', 'wall'),
  def('datacenter.vents', 'feature'),
  def('datacenter.dish', 'cap'),
  def('fortress.base', 'plinth'),
  def('fortress.gate', 'plinth'),
  def('fortress.wall', 'wall'),
  def('fortress.battlement', 'cap'),
  def('kremlin.gate', 'plinth'),
  def('kremlin.wall', 'wall'),
  def('kremlin.merlons', 'cap'),
  def('spasskaya.wall', 'wall'),
  def('spasskaya.clock', 'feature'),
  def('spasskaya.tent', 'feature'),
  def('spasskaya.star', 'cap'),
  def('basil.plinth', 'plinth'),
  def('basil.wall', 'wall'),
  def('basil.drum', 'feature'),
  def('basil.tent', 'feature'),
  def('basil.dome', 'cap'),
]);

/** Catalogue index of a block id, or -1 when unknown. */
export function blockIndex(id: string): number {
  return BLOCKS.findIndex((b) => b.id === id);
}

/** Image file name for a block id: 'plain-1.wall' -> 'block-plain-1-wall.png'. */
export function blockFile(id: string): string {
  return `block-${id.replace('.', '-')}.png`;
}

/** Family for a legacy building type: 1..3 -> 'plain-n'; anything else -> 'plain-1'. */
export function plainFamily(type: number): string {
  return type === 1 || type === 2 || type === 3 ? `plain-${type}` : 'plain-1';
}

/** n for a 'plain-n' family, else null. */
export function plainNumber(family: string): number | null {
  const m = /^plain-(\d+)$/.exec(family);
  return m ? Number(m[1]) : null;
}

/** How a family fills a column: base at the bottom, walls, an optional band, then the crown (ids are full). */
interface Recipe {
  readonly base: readonly string[];
  readonly band: readonly string[];
  readonly crown: readonly string[];
}

function plainRecipe(n: number): Recipe {
  return { base: [], band: [], crown: [`plain-${n}.cap`] };
}

function recipe(family: string, base: string[], band: string[], crown: string[]): Recipe {
  const full = (names: string[]) => names.map((n) => `${family}.${n}`);
  return { base: full(base), band: full(band), crown: full(crown) };
}

export const RECIPES: Readonly<Record<string, Recipe>> = Object.freeze({
  'plain-1': plainRecipe(1),
  'plain-2': plainRecipe(2),
  'plain-3': plainRecipe(3),
  tower: recipe('tower', ['plinth'], ['clock', 'belfry'], ['spire-base', 'spire']),
  cathedral: recipe('cathedral', ['plinth'], ['drum'], ['dome-base', 'dome']),
  refinery: recipe('refinery', ['plinth'], ['tank'], ['stack', 'flare']),
  plant: recipe('plant', ['plinth'], ['tank'], ['chimney', 'smoke']),
  datacenter: recipe('datacenter', ['plinth'], ['vents'], ['dish']),
  fortress: recipe('fortress', ['base'], [], ['battlement']),
  kremlin: recipe('kremlin', [], [], ['merlons']),
  spasskaya: recipe('spasskaya', [], ['clock'], ['tent', 'star']),
  basil: recipe('basil', ['plinth'], ['drum'], ['dome']),
});

/** Families in catalogue order. */
export const FAMILIES: readonly string[] = Object.freeze(Object.keys(RECIPES));

/** Catalogue index of a family's wall block, or -1 for an unknown family. */
export function wallOf(family: string): number {
  return BLOCKS.findIndex((b) => b.family === family && b.role === 'wall');
}

/** Block indices (bottom to top) for a family, following its recipe: base, walls, band, crown. */
export function autoFill(family: string, height: number): number[] {
  const r = RECIPES[family];
  if (wallOf(family) === -1 || !r) throw new Error(`Unknown block family: ${family}`);
  if (height <= 0) return [];
  const crown = r.crown.slice(-Math.min(height, r.crown.length));
  let rest = height - crown.length;
  const base = r.base.slice(0, Math.min(rest, r.base.length));
  rest -= base.length;
  const band = rest >= r.band.length + 1 ? r.band : [];
  rest -= band.length;
  const ids = [...base, ...Array<string>(rest).fill(`${family}.wall`), ...band, ...crown];
  return ids.map(blockIndex);
}

// Format-1 share keys depend on the plain recipe (walls plus a cap on top); changing it would change old links' keys.
/** The legacy building type (1..3) a column is exactly an auto-filled plain building of, else null. */
export function legacyType(column: readonly number[]): number | null {
  for (let n = 1; n <= 3; n++) {
    const fill = autoFill(`plain-${n}`, column.length);
    if (column.length > 0 && fill.every((v, i) => v === column[i])) return n;
  }
  return null;
}
