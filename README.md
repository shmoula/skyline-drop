# Skyline Drop

A one-button city-bomber for desktop and phone browsers. Your plane flies by
itself, dropping one row lower every time it crosses the screen. Press to drop a
bomb (one at a time) and flatten the city before you fly into it. Clear the city
and you land; the next city is taller and denser. Random cities now mix building
families, with the occasional landmark (a clock tower, a cathedral, a fortress).

**Controls:** Space, Enter, or a mouse click or tap on the game screen.

## Run it

```bash
npm install
npm run dev      # play at http://localhost:5173
npm test         # game-rule and skin tests
npm run build    # static site in dist/
```

## Build and share a city

Press **Build a city** on the title screen, or open the game with `#edit` at
the end of the address. Pick a tool, tap or drag on the picture, and type your
name:

- **Draw** sets each column's height in the chosen building style (touch the
  ground to empty a column).
- **Paint** swaps single floors for another block of the style, like a clock or a dome.
- **Stamp** drops a ready-made building, such as a cathedral or a fortress, with one tap.

The draft is kept in your browser, so a reload doesn't lose it. CLEARABLE / TOO
HARD in the corner is the game's own quick check.

- **Play** test-flies your city as one level.
- **Share** stays off until you have cleared *this exact city* yourself; editing
  it again turns Share off until you clear it again. That way every shared city
  is one somebody has beaten. The link carries your best clear as the score to
  beat: on phones it opens the share sheet, elsewhere it copies the link.

**Score:** floors bombed plus the clear bonus, plus a **height bonus** of 20
points for every row the plane is still above the ground when the city falls.
Clearing in fewer passes scores more; a crash gets no height bonus. Friends
see their score against yours, and their best on each city is kept.

Links look like `…/?skin=classic#c=<code>`. The city lives after `#`, so it
never reaches a server. Each code carries a **rules version** that pins plane
speed, bomb speed, plane width and scoring, so an old link keeps playing exactly
as it did when it was shared, even after the game is retuned. The skin only
changes the look; if the link's skin is gone, the city plays in `classic`.
Old links keep working. A city that mixes block kinds uses a longer, newer code
(format 2). Damage from your bombs is never part of a link.

## Make your own skin

The whole look comes from a skin folder: a few small PNGs plus `skin.json`.
Pick one with `?skin=<name>` in the address (default `classic`).
Try `?skin=knit` for the green-on-black look.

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

### Drawing with charts (optional)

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

If you use scans or AI-generated art, shrink it to the exact size without
smoothing, snap every colour to your palette, clean up stray pixels, and let
`skin:qa` be the gate. Record the tools and licences in the skin's `CREDITS.md`.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`: tests, build, and publish
`dist/` to GitHub Pages (enable Pages → "GitHub Actions" in the repo settings).
The build uses relative paths, so it works from any sub-path.

## License

Code: [MIT](LICENSE). Skins carry their own license in their `CREDITS.md` —
the bundled `classic` and `knit` skins are CC0. If you contribute a skin, state its license
there.
