import { autoFill, BLOCKS, FAMILIES, plainNumber } from '../game/blocks';
import { CELL_H, CELL_W } from '../game/grid';
import {
  canPlay,
  canShare,
  setBrush,
  setFamily,
  setMode,
  setName,
  setStamp,
  type EditorMode,
  type EditorState,
} from '../editor/editor';
import { STAMPS } from '../game/stamps';
import type { Skin } from '../skin/types';

type Img = HTMLImageElement;

export interface EditorBarActions {
  update(next: EditorState): void;
  current(): EditorState;
  play(): void;
  share(): void;
  clear(): void;
}

export interface EditorBar {
  elements: HTMLElement[];
  refresh(e: EditorState): void;
  setShareLabel(text: string): void;
}

const MODES: readonly { mode: EditorMode; label: string }[] = [
  { mode: 'draw', label: 'Draw' },
  { mode: 'paint', label: 'Paint' },
  { mode: 'stamp', label: 'Stamp' },
];

const FAMILY_NAMES: Readonly<Record<string, string>> = {
  tower: 'Tower',
  cathedral: 'Cathedral',
  refinery: 'Refinery',
  plant: 'Power plant',
  datacenter: 'Data center',
  fortress: 'Fortress',
  kremlin: 'Kremlin',
  spasskaya: 'Spasskaya',
  basil: "St Basil's",
};

/** Which tool groups row 1 shows besides the mode toggle. */
export function visibleTools(mode: EditorMode): { families: boolean; blocks: boolean; stamps: boolean } {
  return { families: mode !== 'stamp', blocks: mode === 'paint', stamps: mode === 'stamp' };
}

/** Catalogue indices of a family's blocks, in catalogue order. */
export function familyBlocks(family: string): number[] {
  return BLOCKS.flatMap((b, i) => (b.family === family ? [i] : []));
}

/** Human name of a family: 'plain-2' -> 'Style 2'. */
export function familyName(family: string): string {
  const n = plainNumber(family);
  return n !== null ? `Style ${n}` : (FAMILY_NAMES[family] ?? family);
}

/** Friendly palette label: 'tower.spire-base' -> 'Tower spire base'. */
export function blockLabel(id: string): string {
  const [family = '', name = ''] = id.split('.');
  return `${familyName(family)} ${name.replace(/-/g, ' ')}`.trim();
}

export function button(label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function group(className: string, children: HTMLElement[]): HTMLDivElement {
  const g = document.createElement('div');
  g.className = className;
  g.append(...children);
  return g;
}

/** A canvas of block columns side by side (each bottom to top), bottom-aligned, drawn at `scale`. */
function columnsCanvas(skin: Skin<Img>, columns: readonly (readonly number[])[], scale: number): HTMLCanvasElement {
  const floors = Math.max(1, ...columns.map((c) => c.length));
  const c = document.createElement('canvas');
  c.width = CELL_W * columns.length;
  c.height = CELL_H * floors;
  c.style.width = `${c.width * scale}px`;
  c.style.height = `${c.height * scale}px`;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  columns.forEach((column, x) =>
    column.forEach((block, k) => ctx.drawImage(skin.blocks[block]!, x * CELL_W, (floors - 1 - k) * CELL_H)),
  );
  return c;
}

/** A swatch button holding a picture; pressed state is set by refresh. */
function swatchButton(label: string, picture: HTMLCanvasElement, onClick: () => void): HTMLButtonElement {
  const b = button('', onClick);
  b.className = 'swatch';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.append(picture);
  return b;
}

const press = (b: HTMLElement, on: boolean) => b.setAttribute('aria-pressed', String(on));
/** Hide a tool group but keep its space, so the bar is the same height in every mode. */
const off = (g: HTMLElement, on: boolean) => g.classList.toggle('off', on);

/** The editor's two-row bar: tools (mode toggle and its palette), then name, Clear all, Play and Share. */
export function createEditorBar(skin: Skin<Img>, actions: EditorBarActions): EditorBar {
  const edit = (f: (e: EditorState) => EditorState) => actions.update(f(actions.current()));

  const modeButtons = MODES.map(({ mode, label }) => button(label, () => edit((e) => setMode(e, mode))));
  const modes = group('modes', modeButtons);
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Tool');

  const familyButtons = FAMILIES.map((f) =>
    swatchButton(familyName(f), columnsCanvas(skin, [autoFill(f, 3)], 2), () => edit((e) => setFamily(e, f))),
  );
  const families = group('tools', familyButtons);

  let blockButtons: { index: number; el: HTMLButtonElement }[] = [];
  let paletteFamily: string | null = null;
  const blocks = group('tools', []);
  const buildPalette = (family: string) => {
    paletteFamily = family;
    blockButtons = familyBlocks(family).map((index) => ({
      index,
      el: swatchButton(blockLabel(BLOCKS[index]!.id), columnsCanvas(skin, [[index]], 3), () => edit((e) => setBrush(e, index))),
    }));
    blocks.replaceChildren(...blockButtons.map((b) => b.el));
  };

  const stampButtons = STAMPS.map((s) => {
    const b = swatchButton(s.name, columnsCanvas(skin, s.columns, 1), () => edit((e) => setStamp(e, s.id)));
    b.classList.add('stamp');
    return b;
  });
  const stamps = group('tools', stampButtons);

  const name = document.createElement('input');
  name.type = 'text';
  name.maxLength = 10;
  name.placeholder = 'NAME';
  name.setAttribute('aria-label', 'Your name');
  name.autocomplete = 'off';
  name.spellcheck = false;
  name.value = actions.current().name;
  // Don't rewrite the field while typing (breaks IME composition and moves the caret); tidy it afterwards.
  name.addEventListener('input', () => edit((e) => setName(e, name.value)));
  const tidyName = () => {
    const current = actions.current().name;
    if (name.value !== current) name.value = current;
  };
  name.addEventListener('change', tidyName);
  name.addEventListener('blur', tidyName);
  const clearBtn = button('Clear all', actions.clear);
  const playBtn = button('Play', actions.play);
  const shareBtn = button('Share', actions.share);

  // Families + blocks (Draw, Paint) and stamps (Stamp) share one grid cell, sized to the taller of the two.
  const palette = group('palette', [group('layer', [families, blocks]), group('layer', [stamps])]);
  const toolsRow = group('row', [modes, palette]);
  const controlsRow = group('row', [name, clearBtn, playBtn, shareBtn]);

  const refresh = (e: EditorState) => {
    const show = visibleTools(e.mode);
    MODES.forEach(({ mode }, i) => press(modeButtons[i]!, e.mode === mode));
    off(families, !show.families);
    off(blocks, !show.blocks);
    off(stamps, !show.stamps);
    FAMILIES.forEach((f, i) => press(familyButtons[i]!, e.family === f));
    // Built in every mode, so the hidden palette already holds its space before Paint is first chosen.
    if (paletteFamily !== e.family) buildPalette(e.family);
    blockButtons.forEach((b) => press(b.el, e.brush === b.index));
    if (show.stamps) STAMPS.forEach((s, i) => press(stampButtons[i]!, e.stamp === s.id));
    playBtn.disabled = !canPlay(e);
    shareBtn.disabled = !canShare(e);
    shareBtn.title = canShare(e) ? '' : 'Clear your city first to share it';
  };

  return {
    elements: [toolsRow, controlsRow],
    refresh,
    setShareLabel: (text) => {
      shareBtn.textContent = text;
    },
  };
}
