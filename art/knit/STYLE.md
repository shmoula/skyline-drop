# Knit skin — style bible

The contract every asset in this skin follows. Check a new or changed asset
against this page before running `npm run skin:qa -- knit`.

## Look in one line

Green line art on black, like a pixel motif knitted into a dark sweater:
bright green outlines, dim green texture, bright green highlights, no
gradients, no anti-aliasing. Original designs — nothing copied from any
garment or game.

## Palette (exact; nothing else allowed)

| Chart char | Hex       | Name         | Used for                               |
|------------|-----------|--------------|----------------------------------------|
| `K`, `G`   | `#3CC85A` | green        | outlines, text, fire edges             |
| `S`, `L`   | `#1E6B30` | dim green    | mortar, slates, panes, ledges, texture |
| `Y`        | `#7CF08C` | bright green | lit windows, fire and blast cores      |
| `W`, `R`, `B` | `#000000` | black     | fills (same colour as the sky)         |
| `.`        | —         | transparent  | everything else                        |

Background colour: `#000000` (black), from `skin.json`.

## Rules

- **Fills are black.** `W`, `R` and `B` are the background colour, so every
  shape must read by its green outline (and dim texture), never by a fill.
  A tile that comes out invisible, as a solid green blob, or as a shape you
  can't name gets a knit override chart.
- **Fire and explosions are solid green:** a green edge round a bright green
  core (`flames`, `explosion`, the refinery flare). Never black.
- **Texture is dim:** brick mortar, roof slates and dome gores use `S`, so
  they sit behind the bright outline.
- Grid sizes, outline columns and the edge rule are the same as `classic`
  (see `art/classic/STYLE.md`); overrides keep classic's outline columns so
  blocks stack the same way.

## Where the charts come from

`build.json` extends `classic`: knit reuses classic's charts with its own
`legend.json`, so one set of drawings serves both skins. Only the charts in
this folder are redrawn for green on black: `explosion`, `flames`, `rubble`,
the refinery flare, the plant chimney, the tower wall, spire base and spire,
the cathedral drum, dome base and dome, all four fortress blocks, and the Spasskaya star (a bright star over a
dim-textured spire, since classic's red star would vanish into the sky).
