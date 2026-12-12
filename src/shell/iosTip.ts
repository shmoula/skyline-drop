export const TIP_KEY = 'skylinedrop.iosTipDismissed';

/** Whether the player closed the add-to-home-screen tip; false when storage is missing or refuses. */
export function tipDismissed(storage: Storage | null): boolean {
  try {
    return (storage?.getItem(TIP_KEY) ?? null) !== null;
  } catch {
    return false;
  }
}

/** Remember that the tip was closed. Without working storage it simply shows again next visit. */
export function dismissTip(storage: Storage | null): void {
  try {
    storage?.setItem(TIP_KEY, '1');
  } catch {
    // Private mode or full storage.
  }
}
