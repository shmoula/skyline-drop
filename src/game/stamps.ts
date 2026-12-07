import { blockIndex } from './blocks';

/** A prefab of building columns; each column holds block indices, bottom to top. */
export interface Stamp {
  readonly id: string;
  readonly name: string;
  readonly columns: readonly (readonly number[])[];
}

/** Block indices for ids, where 'family.name×n' repeats that block n times. */
function ids(...parts: string[]): number[] {
  return parts.flatMap((p) => {
    const [id, n] = p.split('×');
    const i = blockIndex(id!);
    if (i < 0) throw new Error(`Unknown block id: ${id}`);
    return Array<number>(n === undefined ? 1 : Number(n)).fill(i);
  });
}

const cathedralSide = ids('cathedral.plinth', 'cathedral.wall', 'cathedral.drum', 'cathedral.dome-base', 'cathedral.dome');
const dataCenterTall = ids('datacenter.plinth', 'datacenter.wall×2', 'datacenter.vents', 'datacenter.dish');
const basilSide = ids('basil.plinth', 'basil.wall', 'basil.drum', 'basil.dome');
const kremlinWall = ids('kremlin.wall×2', 'kremlin.merlons');
const fortressEdge = ids('fortress.base', 'fortress.wall', 'fortress.battlement');

export const STAMPS: readonly Stamp[] = Object.freeze([
  {
    id: 'clock-tower',
    name: 'Clock tower',
    columns: [ids('tower.plinth', 'tower.wall×3', 'tower.clock', 'tower.belfry', 'tower.spire-base', 'tower.spire')],
  },
  {
    id: 'cathedral',
    name: 'Cathedral',
    columns: [
      cathedralSide,
      ids('cathedral.plinth', 'cathedral.wall×2', 'cathedral.drum×2', 'cathedral.dome-base', 'cathedral.dome'),
      cathedralSide,
    ],
  },
  {
    id: 'refinery',
    name: 'Refinery',
    columns: [
      ids('refinery.plinth', 'refinery.wall', 'refinery.stack×2', 'refinery.flare'),
      ids('refinery.plinth', 'refinery.tank×2'),
      ids('refinery.plinth', 'refinery.wall×2', 'refinery.stack', 'refinery.flare'),
    ],
  },
  {
    id: 'plant',
    name: 'Power plant',
    columns: [ids('plant.plinth', 'plant.wall×2', 'plant.chimney×2', 'plant.smoke'), ids('plant.plinth', 'plant.tank×2')],
  },
  {
    id: 'datacenter',
    name: 'Data center',
    columns: [
      dataCenterTall,
      ids('datacenter.plinth', 'datacenter.wall×2', 'datacenter.vents'),
      dataCenterTall,
    ],
  },
  {
    id: 'fortress',
    name: 'Fortress',
    columns: [
      fortressEdge,
      fortressEdge,
      ids('fortress.gate', 'fortress.wall', 'fortress.battlement'),
      fortressEdge,
      fortressEdge,
    ],
  },
  {
    // St. Basil's (two onion domes round the tall tent) beside the Kremlin wall and the Spasskaya tower.
    id: 'kremlin',
    name: 'Kremlin',
    columns: [
      basilSide,
      ids('basil.plinth', 'basil.wall×2', 'basil.drum', 'basil.tent', 'basil.dome'),
      basilSide,
      kremlinWall,
      ids('kremlin.gate', 'kremlin.wall', 'spasskaya.wall×2', 'spasskaya.clock', 'spasskaya.tent', 'spasskaya.star'),
      kremlinWall,
      kremlinWall,
    ],
  },
]);

export function stampById(id: string): Stamp | undefined {
  return STAMPS.find((s) => s.id === id);
}
