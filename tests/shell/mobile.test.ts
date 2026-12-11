import { describe, expect, it } from 'vitest';
import {
  fullscreenAction,
  isIos,
  shouldPromptRotate,
  shouldShowIosTip,
  tapStartsRun,
  type Platform,
} from '../../src/shell/mobile';

const desktop: Platform = { touch: false, ios: false, standalone: false, fullscreenEnabled: true };
const android: Platform = { touch: true, ios: false, standalone: false, fullscreenEnabled: true };
const androidApp: Platform = { ...android, standalone: true };
const iphone: Platform = { touch: true, ios: true, standalone: false, fullscreenEnabled: false };
const iphoneApp: Platform = { ...iphone, standalone: true };

describe('desktop', () => {
  it('never prompts, never goes fullscreen, never shows the tip', () => {
    expect(shouldPromptRotate(desktop, true, 800, 1200)).toBe(false);
    expect(fullscreenAction(desktop, false)).toBe('none');
    expect(shouldShowIosTip(desktop, false)).toBe(false);
  });
});

describe('shouldPromptRotate', () => {
  it('prompts a touch device held upright during play', () => {
    expect(shouldPromptRotate(android, true, 390, 844)).toBe(true);
  });

  it('leaves the editor alone', () => {
    expect(shouldPromptRotate(android, false, 390, 844)).toBe(false);
  });

  it('does not prompt in landscape', () => {
    expect(shouldPromptRotate(android, true, 844, 390)).toBe(false);
  });
});

describe('fullscreenAction', () => {
  it('enters fullscreen in an Android browser', () => {
    expect(fullscreenAction(android, false)).toBe('enter');
  });

  it('only locks when already fullscreen', () => {
    expect(fullscreenAction(android, true)).toBe('lock');
  });

  it('only locks in an installed app', () => {
    expect(fullscreenAction(androidApp, false)).toBe('lock');
  });

  it('does nothing in iPhone Safari, which has no fullscreen', () => {
    expect(fullscreenAction(iphone, false)).toBe('none');
  });
});

describe('shouldShowIosTip', () => {
  it('shows in iPhone Safari until dismissed', () => {
    expect(shouldShowIosTip(iphone, false)).toBe(true);
    expect(shouldShowIosTip(iphone, true)).toBe(false);
  });

  it('does not show once launched from the home screen', () => {
    expect(shouldShowIosTip(iphoneApp, false)).toBe(false);
  });

  it('does not show on Android', () => {
    expect(shouldShowIosTip(android, false)).toBe(false);
  });
});

describe('isIos', () => {
  it('recognises an iPhone', () => {
    expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe(true);
  });

  it('recognises an iPad asking for the desktop site', () => {
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
  });

  it('does not mistake a Mac for an iPad', () => {
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
  });

  it('does not mistake Android for iOS', () => {
    expect(isIos('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5)).toBe(false);
  });
});

describe('tapStartsRun', () => {
  it('is true on the title and game-over screens, where a tap starts a run', () => {
    expect(tapStartsRun('title')).toBe(true);
    expect(tapStartsRun('gameOver')).toBe(true);
  });

  it('is false during a run', () => {
    expect(tapStartsRun('playing')).toBe(false);
    expect(tapStartsRun('crashed')).toBe(false);
  });
});
