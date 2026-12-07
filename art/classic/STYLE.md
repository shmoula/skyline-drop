# Classic skin — style bible

The contract every asset in this skin follows. Check a new or changed asset
against this page before running `npm run skin:qa -- classic`.

## Look in one line

Crisp 1-bit-era pixel art on a white sky: black outlines, flat fills, no
gradients, no anti-aliasing. Original designs — not copied from any game.

## Palette (exact; nothing else allowed)

| Chart char | Hex       | Name        | Used for                         |
|------------|-----------|-------------|----------------------------------|
| `K`        | `#000000` | black       | outlines, text, bomb casing      |
| `W`        | `#FFFFFF` | white       | office walls, plane highlight    |
| `S`        | `#B0B0B0` | grey        | bomb body, road, roof ledges     |
| `R`        | `#E04040` | red         | plane body, brick walls, blast   |
| `Y`        | `#F0D040` | yellow      | lit windows, blast core          |
| `G`        | `#40A040` | green       | grass                            |
| `B`        | `#4060D0` | blue        | tower walls                      |
| `L`        | `#80C0F0` | light blue  | panes                            |
| `.`        | —         | transparent | everything else                  |

Background colour: `#FFFFFF` (white), from `skin.json`.

## Rules

- **Grid:** building floor and roof tiles are 16×8; ground tile 16×8; plane
  24×8 (one frame); bomb 4×6; explosion 4 frames of 16×16.
- **Outline:** every building and the plane have a 1 px black (`K`) outline.
  Buildings leave column 0 and 15 transparent so neighbours read as separate.
- **Panes:** windows are 1 px wide, alternating with wall pixels
  (`WLWL…`) or 2 px pairs on the tower (`BLLB…`). Always called "panes".
- **Light:** flat; no shading. Highlights only as single white pixels.
- **Roof:** the top cell of every building. It must line up with the floor
  tile's outline columns so the building reads as one stack.
- **Vocabulary (use exactly):** floor, roof, pane, ledge, antenna, blast.

## Building types

1. **Office** — white walls, light-blue panes, stepped roof.
2. **Brick block** — red walls, yellow lit panes, grey ledge roof.
3. **Tower** — narrow (10 px) blue walls, light-blue paired panes, antenna roof.

## Blocks

Block kit tiles (`block-<family>-<name>.chart`) are 16×8 and stack bottom to
top in the order of the catalogue in `src/game/blocks.ts`.

- **Edge rule:** `plinth` blocks and every `fortress` and `kremlin` block span all 16
  columns, so neighbouring columns join. Every other block leaves columns 0
  and 15 transparent, the same rule as the buildings.
- Stacked blocks line up on the same outline columns as the wall.
- Caps and features may narrow towards the top or overhang slightly (eaves, an onion bulge).
- A feature must still read as part of its family's wall below it.

Families:

- **Tower** — red brick, 10 px wide (outline columns 3 and 12) on a full-width
  plinth with an arched door; yellow clock face, open belfry with a yellow
  bell, green spire with a gold ball.
- **Cathedral** — white arched wall with light-blue panes; striped drum
  (red/white/blue); red/blue/yellow onion dome topped by a black cross.
- **Refinery** — grey pipework (white pipes, red valve); round grey tank with
  a red band; narrow stack; red/yellow flare.
- **Plant** — white wall between grey columns; cylinder tank with a white
  highlight; red-and-white chimney with grey smoke puffs.
- **Datacenter** — blue window grid with grey floor slabs; vent slats; white
  rooftop dish with a yellow feed.
- **Fortress** — red wall with a row of small yellow windows; arched gate
  with a portcullis; stone base; crenellations with arrow slits.
- **Kremlin** — full-width red brick wall with grey mortar and dark slits;
  swallowtail merlons; arched gate trimmed in white.
- **Spasskaya** — 12 px brick tower (outline columns 2 and 13) with white
  cornices and framed panes; yellow clock face; tiered tent with yellow
  pinnacles; green spire under a red star.
- **Basil** — St. Basil's: white-and-red arcade plinth; red wall with
  light-blue panes; red/yellow striped drum on white kokoshnik arches; tall
  white tent netted in yellow; green/yellow swirled onion dome with a gold
  finial.

Effects:

- **Flames** (`flames.chart`, 32×8, two frames): tongues in `R`/`Y`,
  transparent between them, rising from row 7.
- **Rubble** (`rubble.chart`, 16×8): a jagged `W` (background) bite in rows
  0–3 plus a few `S` pieces.
