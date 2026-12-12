import { fullscreenAction, type Platform } from './mobile';

/** The slice of the browser that fullscreen and orientation locking need; every part may be missing. */
export interface LandscapeHost {
  fullscreenElement: Element | null;
  root: { requestFullscreen?(): Promise<void> };
  exitFullscreen?(): Promise<void>;
  orientation?: { lock?(o: 'landscape'): Promise<void>; unlock?(): void };
}

export function landscapeHost(doc: Document): LandscapeHost {
  const orientation = (doc.defaultView?.screen.orientation ?? undefined) as LandscapeHost['orientation'];
  return {
    // Read live: a pending request can land after this host was made.
    get fullscreenElement() {
      return doc.fullscreenElement;
    },
    root: doc.documentElement,
    exitFullscreen: doc.exitFullscreen ? () => doc.exitFullscreen() : undefined,
    orientation: orientation && {
      lock: orientation.lock ? (o) => orientation.lock!(o) : undefined,
      unlock: orientation.unlock ? () => orientation.unlock!() : undefined,
    },
  };
}

/**
 * Fill the screen in landscape where the browser allows it: fullscreen first (Android only locks the
 * orientation of a fullscreen page), then the lock. Refusals are expected on many browsers and ignored.
 * Must be called from inside a tap, which is what lets the page go fullscreen. If `stillPlaying()` turns false
 * while the request is pending (the player went back to the editor), the screen is given back instead.
 */
export async function enterLandscape(
  host: LandscapeHost,
  p: Platform,
  stillPlaying: () => boolean = () => true,
): Promise<void> {
  const action = fullscreenAction(p, host.fullscreenElement !== null);
  if (action === 'none') return;
  if (action === 'enter') {
    try {
      await host.root.requestFullscreen?.();
    } catch {
      // Refused: the lock below may still work in an installed app, and play goes on either way.
    }
  }
  if (!stillPlaying()) {
    leaveLandscape(host);
    return;
  }
  try {
    await host.orientation?.lock?.('landscape');
  } catch {
    // Not supported or not allowed here.
  }
}

/** Give the screen back for the portrait editor: release the lock and leave fullscreen. Never throws. */
export function leaveLandscape(host: LandscapeHost): void {
  try {
    host.orientation?.unlock?.();
  } catch {
    // Nothing was locked, or unlocking is not supported.
  }
  if (host.fullscreenElement !== null) host.exitFullscreen?.().catch(() => {});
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
