import { describe, expect, it } from 'vitest';
import {
  armLandscapeTap,
  enterLandscape,
  leaveLandscape,
  type FullscreenDoc,
  type Orientation,
} from '../../src/shell/landscape';
import type { Platform } from '../../src/shell/mobile';

const android: Platform = { touch: true, ios: false, standalone: false, fullscreenEnabled: true, embedded: false };
const androidApp: Platform = { ...android, standalone: true };
const desktop: Platform = { touch: false, ios: false, standalone: false, fullscreenEnabled: true, embedded: false };
/** Play is still on when the fullscreen request settles. */
const playing = () => true;
const iphone: Platform = { touch: true, ios: true, standalone: false, fullscreenEnabled: false, embedded: false };

/** A document and orientation that record what was asked of them; `fail` names calls that reject or throw. */
function fakeHost(opts: { inFullscreen?: boolean; fail?: string[]; noLock?: boolean } = {}) {
  const calls: string[] = [];
  const fail = new Set(opts.fail ?? []);
  const doc = {
    fullscreenElement: opts.inFullscreen ? ({} as Element) : null,
    documentElement: {
      requestFullscreen: async () => {
        calls.push('requestFullscreen');
        if (fail.has('requestFullscreen')) throw new Error('denied');
      },
    },
    exitFullscreen: async () => {
      calls.push('exitFullscreen');
      if (fail.has('exitFullscreen')) throw new Error('denied');
    },
  } satisfies FullscreenDoc;
  const orientation: Orientation = {
    lock: opts.noLock
      ? undefined
      : async (o) => {
          calls.push(`lock:${o}`);
          if (fail.has('lock')) throw new Error('not supported');
        },
    unlock: () => {
      calls.push('unlock');
      if (fail.has('unlock')) throw new Error('not supported');
    },
  };
  return { doc, orientation, calls };
}

describe('enterLandscape', () => {
  it('goes fullscreen, then locks landscape, in an Android browser', async () => {
    const { doc, orientation, calls } = fakeHost();
    await enterLandscape(doc, orientation, android, playing);
    expect(calls).toEqual(['requestFullscreen', 'lock:landscape']);
  });

  it('only locks when already fullscreen', async () => {
    const { doc, orientation, calls } = fakeHost({ inFullscreen: true });
    await enterLandscape(doc, orientation, android, playing);
    expect(calls).toEqual(['lock:landscape']);
  });

  it('still tries the lock when fullscreen is refused, and does not throw', async () => {
    const { doc, orientation, calls } = fakeHost({ fail: ['requestFullscreen'] });
    await expect(enterLandscape(doc, orientation, android, playing)).resolves.toBeUndefined();
    expect(calls).toEqual(['requestFullscreen', 'lock:landscape']);
  });

  it('does not throw when the lock is refused', async () => {
    const { doc, orientation } = fakeHost({ fail: ['lock'] });
    await expect(enterLandscape(doc, orientation, android, playing)).resolves.toBeUndefined();
  });

  it('does not throw when there is no lock at all', async () => {
    const { doc, orientation, calls } = fakeHost({ noLock: true });
    await expect(enterLandscape(doc, orientation, android, playing)).resolves.toBeUndefined();
    expect(calls).toEqual(['requestFullscreen']);
  });

  it('backs out when play ends while fullscreen is still being entered', async () => {
    let playing = true;
    const { doc, orientation, calls } = fakeHost();
    const request = doc.documentElement.requestFullscreen!;
    doc.documentElement.requestFullscreen = async () => {
      await request();
      doc.fullscreenElement = {} as Element; // the request lands...
      playing = false; // ...after the player already went back to the editor
    };
    await enterLandscape(doc, orientation, android, () => playing);
    expect(calls).toEqual(['requestFullscreen', 'unlock', 'exitFullscreen']); // gives the screen back, never locks
  });

  it('only locks in an installed app', async () => {
    const { doc, orientation, calls } = fakeHost();
    await enterLandscape(doc, orientation, androidApp, playing);
    expect(calls).toEqual(['lock:landscape']);
  });

  it('asks nothing of a desktop browser', async () => {
    const { doc, orientation, calls } = fakeHost();
    await enterLandscape(doc, orientation, desktop, playing);
    expect(calls).toEqual([]);
  });

  it('asks nothing of iPhone Safari', async () => {
    const { doc, orientation, calls } = fakeHost();
    await enterLandscape(doc, orientation, iphone, playing);
    expect(calls).toEqual([]);
  });
});

describe('leaveLandscape', () => {
  it('unlocks and leaves fullscreen', () => {
    const { doc, orientation, calls } = fakeHost({ inFullscreen: true });
    leaveLandscape(doc, orientation);
    expect(calls).toEqual(['unlock', 'exitFullscreen']);
  });

  it('only unlocks when not fullscreen', () => {
    const { doc, orientation, calls } = fakeHost();
    leaveLandscape(doc, orientation);
    expect(calls).toEqual(['unlock']);
  });

  it('does not throw when unlock or exit is refused', () => {
    const { doc, orientation, calls } = fakeHost({ inFullscreen: true, fail: ['unlock', 'exitFullscreen'] });
    expect(() => leaveLandscape(doc, orientation)).not.toThrow();
    expect(calls).toEqual(['unlock', 'exitFullscreen']);
  });
});

describe('armLandscapeTap', () => {
  // A touch only lets a page go fullscreen when the finger lifts, so the request waits for pointerup.
  function setup(armed: boolean) {
    const surface = new EventTarget();
    let fired = 0;
    armLandscapeTap(surface, () => armed, () => fired++);
    return { surface, fired: () => fired };
  }

  it('fires on the lift of a tap that started while a run could start', () => {
    const t = setup(true);
    t.surface.dispatchEvent(new Event('pointerdown'));
    expect(t.fired()).toBe(0);
    t.surface.dispatchEvent(new Event('pointerup'));
    expect(t.fired()).toBe(1);
  });

  it('fires once per tap', () => {
    const t = setup(true);
    t.surface.dispatchEvent(new Event('pointerdown'));
    t.surface.dispatchEvent(new Event('pointerup'));
    t.surface.dispatchEvent(new Event('pointerup'));
    expect(t.fired()).toBe(1);
  });

  it('does not fire for taps during a run', () => {
    const t = setup(false);
    t.surface.dispatchEvent(new Event('pointerdown'));
    t.surface.dispatchEvent(new Event('pointerup'));
    expect(t.fired()).toBe(0);
  });

  it('does not fire when the tap is cancelled', () => {
    const t = setup(true);
    t.surface.dispatchEvent(new Event('pointerdown'));
    t.surface.dispatchEvent(new Event('pointercancel'));
    t.surface.dispatchEvent(new Event('pointerup'));
    expect(t.fired()).toBe(0);
  });
});
