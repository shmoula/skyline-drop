import { describe, expect, it } from 'vitest';
import {
  isIos,
  shouldPromptRotate,
  shouldShowIosTip,
  type Platform,
} from '../../src/shell/mobile';

const desktop: Platform = { touch: false, ios: false, standalone: false, fullscreenEnabled: true, embedded: false };
const android: Platform = { touch: true, ios: false, standalone: false, fullscreenEnabled: true, embedded: false };
const iphone: Platform = { touch: true, ios: true, standalone: false, fullscreenEnabled: false, embedded: false };
const iphoneApp: Platform = { ...iphone, standalone: true };

describe('desktop', () => {
  it('never prompts and never shows the tip', () => {
    expect(shouldPromptRotate(desktop, true, 800, 1200)).toBe(false);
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

describe('shouldShowIosTip', () => {
  it('shows in iPhone Safari until dismissed', () => {
    expect(shouldShowIosTip(iphone, false)).toBe(true);
    expect(shouldShowIosTip(iphone, true)).toBe(false);
  });

  it('does not show once launched from the home screen', () => {
    expect(shouldShowIosTip(iphoneApp, false)).toBe(false);
  });

  it('does not show inside another page, which is what the home screen would get', () => {
    expect(shouldShowIosTip({ ...iphone, embedded: true }, false)).toBe(false);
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
