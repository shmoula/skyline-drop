# Making a skin

The whole look of Skyline Drop comes from a skin folder: a few small PNGs plus
`skin.json`. Pick one with `?skin=<name>` in the address (default `classic`).
Try `?skin=knit` for the green-on-black look.

![The knit skin](images/gameplay-knit.png)

## Steps

1. Copy `public/skins/classic` to `public/skins/<your-name>` (lower-case
   letters, digits and `-` only).
2. Replace the images. Sizes are fixed by the 16×8-pixel game grid:

   | File | Size | Notes |
   |---|---|---|
   | `plane.png` | 8 px tall, ≤ 32 px wide per frame | frames side by side; set `planeFrames` |
   | `bomb.png` | ≤ 16×8 | |
   | `explosion.png` (optional) | ≤ 16 px tall | frames side by side; set `explosionFrames` |
   | `ground.png` | 16×8 | repeated along the bottom |
   | `background.png` (optional) | 320×200 | otherwise `colours.background` fills the sky |
   | `font.png` | 16 × `charWidth` by 4 × `charHeight` | ASCII 32–95 in order, 16 per row |
   | `building-<n>-floor.png` | 16×8 | one pair per building type, `n` from 1 |
   | `building-<n>-roof.png` | 16×8 | drawn on top of each building |
   | `block-<family>-<name>.png` (optional) | 16×8 | list each one in `skin.json` under `"blocks"`; a block you leave out falls back to its family's wall, then to `building-1-floor.png` |
   | `flames.png` (optional) | 32×8 | 2 frames side by side; drawn on a building after the first hit |
   | `rubble.png` (optional) | 16×8 | drawn on a building after the second hit |

3. Edit `skin.json`: `name`, `buildingTypes` (1–3), `font.charWidth/charHeight`,
   `planeFrames`, `explosionFrames`, `colours.background`, and `palette` (every
   hex colour you use).
4. Check it: `npm run skin:qa -- <your-name>` checks sizes, that every colour is
   in your palette, and that there are no half-transparent (blurry) pixels.
5. Open `http://localhost:5173/?skin=<your-name>`.

## Drawing with charts (optional)

Instead of a paint program you can draw each image as a text "knitting chart",
one character per pixel, the way the classic skin is made:

- `art/<skin>/STYLE.md` — the style guide: palette, outline and naming rules.
- `art/<skin>/legend.json` — which character is which colour (`.` = transparent).
- `art/<skin>/<image>.chart` — the pixel rows.
- `npm run skin:build -- <skin>` writes the PNGs into `public/skins/<skin>/`,
  then run `skin:qa`.
- `art/<skin>/build.json` — optional `{"extends": "<base>"}` builds the base skin's
  charts first; charts in your folder with the same name replace them (a chart
  that replaces nothing is an error).
  `art/knit` works this way: it extends `classic` and redraws only what green on black loses.
- `npm run skin:sheet -- <skin> <out.png>` draws a contact sheet of every block,
  flames, rubble and explosion to eyeball the art.

## Scans and generated art

If you use scans or AI-generated art, shrink it to the exact size without
smoothing, snap every colour to your palette, clean up stray pixels, and let
`skin:qa` be the gate. Record the tools and licences in the skin's `CREDITS.md`.

## Licence

Every skin carries its own licence in its `CREDITS.md`. The bundled `classic`
and `knit` skins are CC0. If you contribute a skin, state its licence there.
