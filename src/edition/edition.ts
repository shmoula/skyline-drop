import { FAMILIES, plainNumber } from '../game/blocks';
import { BEST_KEY } from '../shell/bestScore';
import { parseRoute, type Route } from '../shell/route';

/** One published version of the game, from `editions/<id>.json`. */
export interface Edition {
  readonly id: string;
  readonly title: string;
  /** The theme it opens with; the only one it ships unless `skinSwitch` is on. */
  readonly skin: string;
  /** Ship every theme and let `?skin=` pick one. */
  readonly skinSwitch: boolean;
  /** Building families the campaign may use, in catalogue order. */
  readonly families: readonly string[];
  /** City editor, share links and playing shared cities. */
  readonly editor: boolean;
}

const SETTINGS = ['title', 'skin', 'skinSwitch', 'buildings', 'editor'];
/** Characters across the 320 px screen in the usual 8 px font. */
const TITLE_MAX = 40;

const isPlain = (family: string) => plainNumber(family) !== null;

/** What is wrong with a title, or null. The game font draws only these characters, and lower case as upper case. */
function titleProblem(title: unknown): string | null {
  if (typeof title !== 'string' || title.trim() === '') return '"title" must be some text';
  if (title.length > TITLE_MAX) return `"title" must be at most ${TITLE_MAX} characters, is ${title.length}`;
  const bad = [...title].find((c) => !/^[A-Z0-9 !.:-]$/.test(c.toUpperCase()));
  return bad === undefined ? null : `"title" has "${bad}", which the game font can't draw`;
}

function buildingProblems(buildings: unknown): string[] {
  if (buildings === 'all') return [];
  if (!Array.isArray(buildings) || buildings.length === 0) return ['"buildings" must be "all" or a list with at least one family'];
  const known = ['plain', ...FAMILIES.filter((f) => !isPlain(f))];
  return buildings
    .filter((b) => !known.includes(b))
    .map((b) => `"buildings" has unknown family ${JSON.stringify(b)} (known: ${known.join(', ')})`);
}

/**
 * Check and resolve the contents of `editions/<id>.json`; `skins` are the themes that exist.
 * Throws one Error naming the file and every problem, one per line.
 */
export function parseEdition(id: string, raw: unknown, skins: readonly string[]): Edition {
  const fail = (problems: string[]) => new Error(problems.map((p) => `editions/${id}.json: ${p}`).join('\n'));
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw fail(['must be a JSON object']);
  const o = raw as Record<string, unknown>;

  const problems = Object.keys(o)
    .filter((k) => !SETTINGS.includes(k))
    .map((k) => `unknown setting "${k}" (known: ${SETTINGS.join(', ')})`);
  const badTitle = titleProblem(o.title);
  if (badTitle) problems.push(badTitle);
  if (!skins.includes(o.skin as string)) problems.push(`"skin" is ${JSON.stringify(o.skin)}, must be one of: ${skins.join(', ')}`);
  for (const key of ['skinSwitch', 'editor']) {
    if (typeof o[key] !== 'boolean') problems.push(`"${key}" must be true or false`);
  }
  problems.push(...buildingProblems(o.buildings));
  if (problems.length > 0) throw fail(problems);

  const allowed = o.buildings === 'all' ? null : (o.buildings as string[]);
  return {
    id,
    title: (o.title as string).trim(),
    skin: o.skin as string,
    skinSwitch: o.skinSwitch as boolean,
    families: FAMILIES.filter((f) => allowed === null || allowed.includes(isPlain(f) ? 'plain' : f)),
    editor: o.editor as boolean,
  };
}

/** The skin to load for the address's query string. */
export function editionSkin(e: Edition, search: string): string {
  const asked = e.skinSwitch ? new URLSearchParams(search).get('skin') : null;
  return asked !== null && /^[a-z0-9-]+$/.test(asked) ? asked : e.skin;
}

/** The mode to open for the address's hash. Without the editor, its links open the normal game. */
export function editionRoute(e: Edition, hash: string): Route {
  return e.editor ? parseRoute(hash) : { kind: 'normal' };
}

/**
 * Where the campaign's best score is stored. Editions can share a web address (itch.io hosts many games on
 * one), so each has its own; `full` keeps the original key so existing players keep their score.
 */
export function editionBestKey(e: Edition): string {
  return e.id === 'full' ? BEST_KEY : `skylinedrop.${e.id}.best`;
}
