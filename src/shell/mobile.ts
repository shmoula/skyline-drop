import type { Phase } from '../game/game';

/** What the game needs to know about the device to decide how to fill a phone screen. */
export interface Platform {
  /** A finger is the main pointer: phones and tablets. Everything mobile-only is gated on this. */
  touch: boolean;
  ios: boolean;
  /** Launched from the home screen, with no browser bars. */
  standalone: boolean;
  fullscreenEnabled: boolean;
}

/** iPhone, iPod or iPad, including an iPad asking for the desktop site (a "Macintosh" with a touch screen). */
export function isIos(ua: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
}

export function readPlatform(win: Window): Platform {
  const nav = win.navigator as Navigator & { standalone?: boolean };
  return {
    touch: win.matchMedia('(pointer: coarse)').matches,
    ios: isIos(nav.userAgent, nav.maxTouchPoints),
    standalone:
      nav.standalone === true || win.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches,
    fullscreenEnabled: win.document.fullscreenEnabled === true,
  };
}

/** Play needs landscape: ask a phone held upright to turn. The editor stays portrait. */
export function shouldPromptRotate(p: Platform, playing: boolean, w: number, h: number): boolean {
  return p.touch && playing && h > w;
}

/** What the tap that starts a run should do to get a full, landscape screen. */
export function fullscreenAction(p: Platform, inFullscreen: boolean): 'enter' | 'lock' | 'none' {
  if (!p.touch) return 'none';
  if (p.standalone || inFullscreen) return 'lock';
  return p.fullscreenEnabled ? 'enter' : 'none';
}

/** iPhone Safari can't go fullscreen, so suggest adding the game to the home screen. */
export function shouldShowIosTip(p: Platform, dismissed: boolean): boolean {
  return p.touch && p.ios && !p.standalone && !dismissed;
}

/** The screens where a tap starts a run: the moment to ask for fullscreen landscape again. */
export function tapStartsRun(phase: Phase): boolean {
  return phase === 'title' || phase === 'gameOver';
}
