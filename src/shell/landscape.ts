import type { Platform } from './mobile';

/** The slice of `document` that fullscreen needs. The real `document` fits it as is. */
export interface FullscreenDoc {
  readonly fullscreenElement: Element | null;
  readonly documentElement: { requestFullscreen?(): Promise<void> };
  exitFullscreen?(): Promise<void>;
}

/** The slice of `screen.orientation` used here. Many browsers lack `lock`, and some lack the object. */
export interface Orientation {
  lock?(o: 'landscape'): Promise<void>;
  unlock?(): void;
}

/**
 * Fill the screen in landscape where the browser allows it: fullscreen first (Android only locks the
 * orientation of a fullscreen page), then the lock. Refusals are expected on many browsers and ignored.
 * Must be called from inside a tap, which is what lets the page go fullscreen. If `stillPlaying()` turns false
 * while the request is pending (the player went back to the editor), the screen is given back instead.
 */
export async function enterLandscape(
  doc: FullscreenDoc,
  orientation: Orientation | undefined,
  p: Platform,
  stillPlaying: () => boolean,
): Promise<void> {
  if (!p.touch) return;
  // An installed app or a page already fullscreen only needs the lock.
  if (!p.standalone && doc.fullscreenElement === null) {
    if (!p.fullscreenEnabled) return;
    try {
      await doc.documentElement.requestFullscreen?.();
    } catch {
      // Refused: the lock below may still work in an installed app, and play goes on either way.
    }
  }
  if (!stillPlaying()) {
    leaveLandscape(doc, orientation);
    return;
  }
  try {
    await orientation?.lock?.('landscape');
  } catch {
    // Not supported or not allowed here.
  }
}

/** Give the screen back for the portrait editor: release the lock and leave fullscreen. Never throws. */
export function leaveLandscape(doc: FullscreenDoc, orientation: Orientation | undefined): void {
  try {
    orientation?.unlock?.();
  } catch {
    // Nothing was locked, or unlocking is not supported.
  }
  if (doc.fullscreenElement !== null) doc.exitFullscreen?.().catch(() => {});
}

/**
 * Call `go` when a tap that began while `armed()` lifts. A touch only lets a page go fullscreen on the lift
 * (pointerup), not on the press, so the request can't ride on the game button's pointerdown.
 */
export function armLandscapeTap(surface: EventTarget, armed: () => boolean, go: () => void): void {
  let pending = false;
  surface.addEventListener('pointerdown', () => {
    pending = armed();
  });
  surface.addEventListener('pointercancel', () => {
    pending = false;
  });
  surface.addEventListener('pointerup', () => {
    if (!pending) return;
    pending = false;
    go();
  });
}
