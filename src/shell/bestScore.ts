/** Storage key of the normal game's best score. */
export const BEST_KEY = 'skylinedrop.best';

/** Storage key of one shared city's best score, from its `cityKey`. */
export function cityBestKey(cityKey: string): string {
  return `skylinedrop.city.${cityKey}`;
}

/** Best score stored under `key`; 0 when storage is missing, blocked or holds garbage. */
export function readBest(storage: Pick<Storage, 'getItem'> | null, key: string): number {
  try {
    const n = Number(storage?.getItem(key));
    return Number.isInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

/** Save a best score under `key`; failures (private mode, quota) are ignored. */
export function writeBest(storage: Pick<Storage, 'setItem'> | null, key: string, best: number): void {
  try {
    storage?.setItem(key, String(best));
  } catch {
    // Not worth interrupting the game over.
  }
}
