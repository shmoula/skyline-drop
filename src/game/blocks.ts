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

/** Block indices (bottom to top) for a family: walls, topped by a cap if the family has one. */
export function autoFill(family: string, height: number): number[] {
  const wall = BLOCKS.findIndex((b) => b.family === family && b.role === 'wall');
  if (wall === -1) throw new Error(`Unknown block family: ${family}`);
  const cap = BLOCKS.findIndex((b) => b.family === family && b.role === 'cap');
  const out: number[] = [];
  for (let i = 0; i < height; i++) out.push(i === height - 1 && cap !== -1 ? cap : wall);
  return out;
}

// Format-1 share keys depend on plain families auto-filling as walls plus a cap on top; changing autoFill for plain-* would change old links' keys.
/** The legacy building type (1..3) a column is exactly an auto-filled plain building of, else null. */
export function legacyType(column: readonly number[]): number | null {
  for (let n = 1; n <= 3; n++) {
    const fill = autoFill(`plain-${n}`, column.length);
    if (column.length > 0 && fill.every((v, i) => v === column[i])) return n;
  }
  return null;
}
