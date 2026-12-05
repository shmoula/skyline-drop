import { decodeCityAllowEmpty, encodeCity } from '../city/code';
import { newEditor, setBrush, setFamily, setMode, setStamp, type EditorMode, type EditorState } from '../editor/editor';
import { plainFamily } from '../game/blocks';
import { CURRENT_RULES } from '../game/rules';

export const DRAFT_KEY = 'skylinedrop.draft';
const CITY_BEST_PREFIX = 'skylinedrop.city.';

/** Persist the editor draft; failures (private mode, quota) are ignored. */
export function saveDraft(storage: Pick<Storage, 'setItem'> | null, e: EditorState): void {
  try {
    const code = encodeCity({ rules: CURRENT_RULES, city: e.city, name: e.name.trimEnd(), score: 0 });
    storage?.setItem(DRAFT_KEY, JSON.stringify({ code, cleared: e.clearedScore, mode: e.mode, family: e.family, brush: e.brush, stamp: e.stamp }));
  } catch {
    // Losing a draft is not worth interrupting the editor.
  }
}

/** Restore the draft; null when missing, blocked or invalid. */
export function loadDraft(storage: Pick<Storage, 'getItem'> | null): EditorState | null {
  try {
    const raw = storage?.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { code, cleared, style, mode, family, brush, stamp } = parsed as Record<string, unknown>;
    if (typeof code !== 'string') return null;
    const shared = decodeCityAllowEmpty(code);
    if (!shared) return null;
    const clearedScore =
      shared.rules === CURRENT_RULES && typeof cleared === 'number' && Number.isInteger(cleared) && cleared >= 0 ? cleared : null;
    // A draft from before families stored a plain building style instead.
    const restoredFamily = family === undefined && typeof style === 'number' ? plainFamily(style) : family;
    // Each setter ignores a value it doesn't accept, leaving the default; family first, as it resets the brush.
    let e: EditorState = { ...newEditor(), city: shared.city, name: shared.name, clearedScore };
    if (typeof restoredFamily === 'string') e = setFamily(e, restoredFamily);
    if (typeof brush === 'number') e = setBrush(e, brush);
    if (typeof mode === 'string') e = setMode(e, mode as EditorMode);
    if (typeof stamp === 'string') e = setStamp(e, stamp);
    return e;
  } catch {
    return null;
  }
}

/** Best score for one city; 0 when storage is missing, blocked or holds garbage. */
export function readCityBest(storage: Pick<Storage, 'getItem'> | null, key: string): number {
  try {
    const n = Number(storage?.getItem(CITY_BEST_PREFIX + key));
    return Number.isInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function writeCityBest(storage: Pick<Storage, 'setItem'> | null, key: string, best: number): void {
  try {
    storage?.setItem(CITY_BEST_PREFIX + key, String(best));
  } catch {
    // Ignored.
  }
}
