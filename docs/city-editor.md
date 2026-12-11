# City editor and share links

![The city editor](images/editor.png)

## Building a city

Press **Build a city** on the title screen, or open the game with `#edit` at
the end of the address. Pick a tool, tap or drag on the picture, and type your
name:

- **Draw** sets each column's height in the chosen building style (touch the
  ground to empty a column).
- **Paint** swaps single floors for another block of the style, like a clock or a dome.
- **Stamp** drops a ready-made building, such as a cathedral, a fortress or the
  Kremlin, with one tap.

The draft is kept in your browser, so a reload doesn't lose it. CLEARABLE / TOO
HARD in the corner is the game's own quick check.

- **Play** test-flies your city as one level.
- **Share** stays off until you have cleared *this exact city* yourself; editing
  it again turns Share off until you clear it again. That way every shared city
  is one somebody has beaten. The link carries your best clear as the score to
  beat: on phones it opens the share sheet, elsewhere it copies the link.

## Scoring

Floors bombed plus the clear bonus, plus a **height bonus** of 20 points for
every row the plane is still above the ground when the city falls. Clearing in
fewer passes scores more; a crash gets no height bonus. Friends see their score
against yours, and their best on each city is kept.

## Link format

Links look like `…/?skin=classic#c=<code>`. The city lives after `#`, so it
never reaches a server.

- Each code carries a **rules version** that pins plane speed, bomb speed, plane
  width and scoring, so an old link keeps playing exactly as it did when it was
  shared, even after the game is retuned.
- The skin only changes the look; if the link's skin is gone, the city plays in
  `classic`.
- Old links keep working. A city that mixes block kinds uses a longer, newer
  code (format 2).
- Damage from your bombs is never part of a link.
