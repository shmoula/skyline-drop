import { cityKey, decodeCity, encodeCity, type SharedCity } from './city/code';
import {
  canPlay,
  canShare,
  clearAll,
  newEditor,
  applyAt,
  applyStroke,
  recordClear,
  toShared,
  type Cell,
  type EditorState,
} from './editor/editor';
import { editionBestKey, editionRoute, editionSkin } from './edition/edition';
import { isClearable, newCityGame, newGame, step, type GameState } from './game/game';
import { COLS, ROWS, SCREEN_H, SCREEN_W } from './game/grid';
import { CURRENT_RULES, getRules } from './game/rules';
import { createRenderer } from './render/renderer';
import { cityBestKey, readBest, writeBest } from './shell/bestScore';
import { loadDraft, saveDraft } from './shell/cityStore';
import { advanceClock, frameElapsed, STEP_MS } from './shell/clock';
import { button, createEditorBar } from './shell/editorBar';
import { createButton } from './shell/input';
import { dismissTip, tipDismissed } from './shell/iosTip';
import { createLoupe } from './shell/loupe';
import { armLandscapeTap, enterLandscape, leaveLandscape } from './shell/landscape';
import { readPlatform, shouldPromptRotate, shouldShowIosTip } from './shell/mobile';
import { shareUrl } from './shell/route';
import { edgeStrips, fitSafe, type Strip } from './shell/viewport';
import { loadSkin } from './skin/load';
import type { Skin } from './skin/types';

type Check = 'clearable' | 'too-hard' | 'empty';
type Img = HTMLImageElement;

const edition = __EDITION__;

const CHECK_DELAY_MS = 150;
const COPIED_MS = 2000;

function showError(message: string, action?: { label: string; run: () => void }): void {
  const box = document.getElementById('error')!;
  box.replaceChildren(message);
  if (action) {
    const btn = document.createElement('button');
    btn.textContent = action.label;
    btn.addEventListener('click', action.run);
    box.append('\n\n', btn);
  }
  box.hidden = false;
}

const showSkinError = (message: string) => showError(`This skin can't be used:\n\n${message}`);

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const loadImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${url}`));
    img.src = url;
  });

const fetchJson = async (url: string): Promise<unknown> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};

const loadNamedSkin = (name: string) => loadSkin(`./skins/${name}/`, loadImage, fetchJson);

/** Load the requested skin; shared links fall back to the edition's own so a city still plays. */
async function loadSkinWithFallback(fallback: boolean): Promise<{ skin: Skin<Img>; name: string }> {
  const name = editionSkin(edition, location.search);
  try {
    return { skin: await loadNamedSkin(name), name };
  } catch (e) {
    if (!fallback || name === edition.skin) throw e;
    return { skin: await loadNamedSkin(edition.skin), name: edition.skin };
  }
}

/** The restored draft, or a fresh editor. */
function restoreDraft(storage: Storage | null): EditorState {
  return loadDraft(storage) ?? newEditor();
}

async function start(): Promise<void> {
  window.addEventListener('hashchange', () => location.reload());
  const route = editionRoute(edition, location.hash);

  let shared: SharedCity | null = null;
  if (route.kind === 'play') {
    shared = decodeCity(route.code);
    if (!shared) {
      showError('This city link is broken or from a newer version of the game.', {
        label: 'Play the normal game',
        run: () => {
          location.hash = '';
        },
      });
      return;
    }
  }

  let skinInfo: { skin: Skin<Img>; name: string };
  try {
    skinInfo = await loadSkinWithFallback(route.kind === 'play');
  } catch (e) {
    showSkinError(e instanceof Error ? e.message : String(e));
    return;
  }
  const { skin } = skinInfo;

  const screen = document.getElementById('game') as HTMLCanvasElement;
  // The picture plus its margins: taps anywhere on it count as the game's button.
  const stage = document.getElementById('stage')!;
  const bar = document.getElementById('bar')!;
  const safe = document.getElementById('safe')!;
  const rotate = document.getElementById('rotate')!;
  const platform = readPlatform(window);
  const backdrop = document.getElementById('backdrop') as HTMLCanvasElement;
  const backdropCtx = backdrop.getContext('2d')!;
  // The spare space around the picture, refilled every play frame from the edges of its sky and ground.
  let strips: Strip[] = [];
  const out = screen.getContext('2d')!;
  const offscreen = document.createElement('canvas');
  offscreen.width = SCREEN_W;
  offscreen.height = SCREEN_H;
  const renderer = createRenderer(offscreen.getContext('2d')!, skin, edition.title);
  // Sky and ground only, so the edge strips never smear the plane or a building out to the screen's corners.
  const scenery = document.createElement('canvas');
  scenery.width = SCREEN_W;
  scenery.height = SCREEN_H;
  const sceneryCtx = scenery.getContext('2d')!;
  const loupe = createLoupe(document.getElementById('loupe') as HTMLCanvasElement, renderer.lineColour);
  // The touch being magnified (edit mode, Paint only): its client position and the cell under it, unclamped.
  let finger: { id: number; x: number; y: number; col: number; row: number } | null = null;
  const hideLoupe = () => {
    finger = null;
    loupe.hide();
  };

  const fit = () => {
    const barH = bar.hidden ? 0 : bar.offsetHeight;
    const vp = fitSafe(safe.getBoundingClientRect(), window.innerHeight, barH);
    const dpr = window.devicePixelRatio || 1;
    Object.assign(screen.style, { left: `${vp.x}px`, top: `${vp.y}px`, width: `${vp.width}px`, height: `${vp.height}px` });
    screen.width = Math.round(vp.width * dpr);
    screen.height = Math.round(vp.height * dpr);
    backdrop.width = Math.round(window.innerWidth * dpr);
    backdrop.height = Math.round(window.innerHeight * dpr);
    backdropCtx.setTransform(dpr, 0, 0, dpr, 0, 0); // strips are in CSS pixels
    // Phones only: desktop keeps its black letterbox.
    strips = platform.touch ? edgeStrips(vp, window.innerWidth, window.innerHeight) : [];
  };
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
  // The bar's height changes with its contents (the editor's tool row differs per mode), so refit when it does.
  new ResizeObserver(fit).observe(bar);

  /** Replace the bar's controls (null hides it) and refit the canvas around it. */
  const setBar = (controls: HTMLElement[] | null) => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && bar.contains(active)) active.blur();
    bar.replaceChildren(...(controls ?? []));
    bar.hidden = controls === null;
    fit();
  };

  const storage = safeStorage();
  const rules = getRules(CURRENT_RULES)!;

  // The game being played (null while the editor is showing) and its one button.
  let state: GameState | null = null;
  let gameButton: ReturnType<typeof createButton> | null = null;
  let onGameOver: (s: GameState) => void = () => {};
  let onTitleChange: (onTitle: boolean) => void = () => {};
  let savedBest = 0;
  let writeGameBest: (best: number) => void = () => {};

  const startGame = (s: GameState, opts: { writeBest: (best: number) => void; onGameOver?: (s: GameState) => void }) => {
    state = s;
    savedBest = s.best;
    writeGameBest = opts.writeBest;
    onGameOver = opts.onGameOver ?? (() => {});
    gameButton ??= createButton(window, stage);
  };
  // A tap that starts a run also asks for fullscreen landscape (Android), on the finger's lift. It is a
  // listener of its own, so the game's button still sees the press and the run starts.
  armLandscapeTap(
    stage,
    () => state?.phase === 'title' || state?.phase === 'gameOver',
    () => void enterLandscape(document, window.screen.orientation, platform, () => state !== null),
  );
  const stopGame = () => {
    gameButton?.dispose();
    gameButton = null;
    state = null;
  };

  // Editor (edit mode only).
  let editor: EditorState | null = null;
  let check: Check = 'empty';

  if (route.kind === 'normal') {
    const buildBtn = button('Build a city', () => {
      location.hash = '#edit';
    });
    // iPhone Safari can't go fullscreen: on the title screen, suggest adding the game to the home screen.
    const tip = document.getElementById('tip')!;
    let tipClosed = tipDismissed(storage);
    tip.querySelector('button')!.addEventListener('click', () => {
      tipClosed = true;
      dismissTip(storage);
      tip.hidden = true;
    });
    let onTitle: boolean | null = null;
    onTitleChange = (t) => {
      if (t === onTitle) return;
      onTitle = t;
      setBar(t && edition.editor ? [buildBtn] : null);
      tip.hidden = !(t && shouldShowIosTip(platform, tipClosed));
    };
    const bestKey = editionBestKey(edition);
    startGame(
      newGame({
        best: readBest(storage, bestKey),
        seed: (Math.random() * 2 ** 32) >>> 0,
        planeWidth: skin.plane.width / skin.manifest.planeFrames,
        buildingTypes: skin.manifest.buildingTypes,
        families: edition.families,
      }),
      { writeBest: (b) => writeBest(storage, bestKey, b) },
    );
    onTitleChange(true); // show the bar before the first frame so the canvas doesn't jump
  } else if (route.kind === 'play' && shared) {
    const city = shared;
    const key = cityBestKey(cityKey(city));
    setBar([
      button('Build your own', () => {
        // Name the skin that actually loaded: if the link's skin was missing we fell back to our own,
        // and edit mode doesn't fall back, so keeping the link's ?skin= would show a skin error.
        location.href = `${location.pathname}?skin=${skinInfo.name}#edit`;
      }),
    ]);
    startGame(
      newCityGame({
        city: city.city,
        rules: getRules(city.rules)!,
        best: readBest(storage, key),
        challenge: { name: city.name, score: city.score },
      }),
      { writeBest: (b) => writeBest(storage, key, b) },
    );
  } else {
    editor = restoreDraft(storage);
    let checkTimer: ReturnType<typeof setTimeout> | null = null;
    const runCheck = () => {
      checkTimer = null;
      check = editor && canPlay(editor) ? (isClearable(editor.city, rules) ? 'clearable' : 'too-hard') : 'empty';
    };
    const scheduleCheck = () => {
      if (checkTimer !== null) clearTimeout(checkTimer);
      checkTimer = setTimeout(runCheck, CHECK_DELAY_MS);
    };

    let copiedTimer: ReturnType<typeof setTimeout> | null = null;
    const editorBar = createEditorBar(skin, {
      update: (next) => update(next),
      current: () => editor!,
      play: () => playTest(),
      share: () => void share(),
      clear: () => update(clearAll(editor!)),
    });
    const refreshBar = () => editorBar.refresh(editor!);

    const update = (next: EditorState) => {
      const prev = editor!;
      if (next === prev) return;
      editor = next;
      saveDraft(storage, next);
      refreshBar();
      if (next.city !== prev.city) scheduleCheck();
    };

    const share = async () => {
      const e = editor!;
      if (!canShare(e)) return;
      const url = shareUrl(location, skinInfo.name, encodeCity(toShared(e, CURRENT_RULES)));
      const text = `Can you beat my ${e.clearedScore} on my ${edition.title} city?`;
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({ text, url });
        } catch {
          // Cancelled by the player, or blocked: nothing to do.
        }
        return;
      }
      try {
        await navigator.clipboard.writeText(`${text} ${url}`);
        editorBar.setShareLabel('Link copied');
        if (copiedTimer !== null) clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => {
          editorBar.setShareLabel('Share');
          copiedTimer = null;
        }, COPIED_MS);
      } catch {
        window.prompt('Copy this link:', url);
      }
    };

    const showEditor = () => {
      // Leaving while clearing or landing: the clear is already earned, so record it before the game is dropped.
      if (state?.clearedRow != null) update(recordClear(editor!, state.score));
      stopGame();
      leaveLandscape(document, window.screen.orientation);
      setBar(editorBar.elements);
      refreshBar();
    };
    const playTest = () => {
      const e = editor!;
      if (!canPlay(e)) return;
      setBar([button('Back to editor', showEditor)]);
      startGame(newCityGame({ city: e.city, rules, best: e.clearedScore ?? 0, challenge: null }), {
        writeBest: () => {},
        onGameOver: (s) => {
          if (s.clearedRow !== null) update(recordClear(editor!, s.score));
        },
      });
    };

    /** The grid cell under the pointer, which may lie off the picture. */
    const rawCellAt = (ev: PointerEvent): Cell => {
      const rect = screen.getBoundingClientRect();
      return {
        col: Math.floor(((ev.clientX - rect.left) / rect.width) * COLS),
        row: Math.floor(((ev.clientY - rect.top) / rect.height) * ROWS),
      };
    };
    /** The grid cell under the pointer, or null when it is off the picture. */
    const cellAt = (ev: PointerEvent): Cell | null => {
      const { col, row } = rawCellAt(ev);
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
      return { col, row };
    };

    // Pointer down applies the current tool; moving with the main button held continues the stroke.
    // A stroke belongs to the pointer that started it: other touches are ignored until it ends, so
    // interpolation never joins two fingers' paths.
    let strokePointer: number | null = null;
    let lastCell: Cell | null = null;
    screen.addEventListener('pointerdown', (ev) => {
      if (state !== null || !editor) return;
      ev.preventDefault();
      if (strokePointer !== null && strokePointer !== ev.pointerId) return;
      strokePointer = ev.pointerId;
      screen.setPointerCapture(ev.pointerId);
      const cell = cellAt(ev);
      lastCell = cell;
      if (cell) update(applyAt(editor, cell.col, cell.row));
    });
    screen.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== strokePointer) return;
      if (state !== null || !editor || !(ev.buttons & 1)) {
        lastCell = null;
        return;
      }
      const cell = cellAt(ev);
      if (cell) update(applyStroke(editor, lastCell, cell));
      lastCell = cell;
    });
    const endStroke = (ev: PointerEvent) => {
      if (ev.pointerId !== strokePointer) return;
      strokePointer = null;
      lastCell = null;
    };
    screen.addEventListener('pointerup', endStroke);
    screen.addEventListener('pointercancel', endStroke);
    screen.addEventListener('lostpointercapture', endStroke);

    // The loupe follows a touch in Paint mode; mouse and pen never show it.
    const trackFinger = (ev: PointerEvent) => {
      finger = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, ...rawCellAt(ev) };
    };
    screen.addEventListener('pointerdown', (ev) => {
      if (state === null && editor?.mode === 'paint' && ev.pointerType === 'touch') trackFinger(ev);
    });
    screen.addEventListener('pointermove', (ev) => {
      if (finger?.id === ev.pointerId) trackFinger(ev);
    });
    const releaseFinger = (ev: PointerEvent) => {
      if (finger?.id === ev.pointerId) hideLoupe();
    };
    screen.addEventListener('pointerup', releaseFinger);
    screen.addEventListener('pointercancel', releaseFinger);

    showEditor();
    runCheck();
  }

  fit();

  if (import.meta.env.DEV) {
    // Dev-only hook for manual testing in the browser console; stripped from production builds.
    Object.defineProperty(window, '__skyline', {
      value: {
        get state() {
          return state;
        },
        set state(v: GameState | null) {
          if (v) state = v;
        },
        get editor() {
          return editor;
        },
        step,
      },
    });
  }

  let pressed = false;
  let acc = 0;
  let last: number | null = null;
  document.addEventListener('visibilitychange', () => {
    last = null; // resume without counting the hidden time
  });

  const frame = (now: number) => {
    // A phone held upright during play freezes the game behind the turn-your-phone prompt.
    const paused = shouldPromptRotate(platform, state !== null, window.innerWidth, window.innerHeight);
    rotate.hidden = !paused;
    const elapsed = frameElapsed(last, now, paused);
    last = now;
    const clock = advanceClock(acc, elapsed);
    acc = clock.accMs;

    const current = state;
    if (current === null) {
      pressed = false;
      renderer.drawEditor(editor!, check);
    } else {
      const tapped = gameButton?.consume() ?? false;
      // Keep a press until a step can use it; a tap on the turn-your-phone prompt is not a bomb.
      pressed = !paused && (tapped || pressed);
      let s = current;
      for (let i = 0; i < clock.steps; i++) {
        const prev = s;
        s = step(prev, { pressed }, STEP_MS);
        pressed = false;
        if (prev.phase !== 'gameOver' && s.phase === 'gameOver') onGameOver(s);
      }
      state = s;
      if (s.best !== savedBest) {
        writeGameBest(s.best);
        savedBest = s.best;
      }
      onTitleChange(s.phase === 'title');
      renderer.draw(s);
    }
    out.imageSmoothingEnabled = false;
    out.drawImage(offscreen, 0, 0, screen.width, screen.height);
    backdropCtx.clearRect(0, 0, backdrop.width, backdrop.height);
    if (current !== null && strips.length > 0) {
      renderer.scenery(sceneryCtx);
      backdropCtx.imageSmoothingEnabled = false;
      for (const st of strips) backdropCtx.drawImage(scenery, st.sx, st.sy, st.sw, st.sh, st.dx, st.dy, st.dw, st.dh);
    }
    if (finger) {
      // Leaving the editor or switching away from Paint ends the loupe, even mid-touch.
      if (current === null && editor?.mode === 'paint') loupe.draw(offscreen, finger.col, finger.row, finger.x, finger.y);
      else hideLoupe();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

start().catch((e: unknown) => showSkinError(e instanceof Error ? e.message : String(e)));
