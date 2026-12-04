# Circuit Craftsman: Agent Guide

A standalone Phaser 3 puzzle game. Turn the wire pieces on a circuit board
until current from the battery reaches every bulb. Forty boards, ten each at
4×4, 5×5, 6×6 and 7×7, are generated from fixed seeds. English and Chinese;
the language follows `?lang=`, then the saved choice, then the browser.

## Run and check

Requires Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
npm test
npm run build
```

The build writes a static site to `dist/` with relative URLs, the artwork, the
Nunito font and the licenses of the bundled code. Sounds are synthesized.

## Module map

| Area | Files |
| --- | --- |
| Board generator and the forty seeds | `src/game/levels.ts` |
| Ports, connectivity and star scoring | `src/game/rules.ts` |
| Turns, undo, hints and screen state | `src/game/session.ts` |
| Progress and settings | `src/game/save.ts` |
| SAT-based hint search | `src/game/solver.ts`, `src/solver.worker.ts` |
| Board drawing, input and animation | `src/board.ts` |
| Title, interface, dialogs and layout | `src/main.ts`, `src/style.css` |
| Artwork and its imports | `src/art/`, `src/art.ts` |
| Font | `src/fonts.css`, `src/fonts/` |
| English and Chinese text | `src/i18n.ts` |
| Synthesized sound effects | `src/audio.ts` |
| Cover staging | `src/cover.ts` |
| Design document | `canvas/` |
| Tests | `tests/` |

## Editing rules

- Keep the rules: ports connect only when they face each other, any
  connection that lights every bulb wins, hints cap the attempt at two stars,
  undo does not refund moves and restart resets the attempt.
- Boards are generated at load. Changing `plan()`, the seeds or the random
  sequence in `levels.ts` changes every affected board, so players' saved
  stars no longer match the puzzles. Bump `SAVE_KEY` in `save.ts` when that
  happens and say so in the PR.
- The look is a workbench at night: walnut panels with brass trim, cream
  ceramic tiles, copper pipes, buttons that press down and amber segment
  digits. Keep new interface pieces in that style; colours are the custom
  properties at the top of `src/style.css` and `COLOR` in `src/board.ts`.
- Pipes are drawn in code so they meet at cell edges; painted sprites are
  for objects that do not join (tiles, bulbs, battery, parts, icons). New art
  should match the existing sheets: generate on a flat magenta background, key
  it out, trim it, save WebP in `src/art/`, import it in `src/art.ts` and list
  it in `CREDITS.md`.
- Add text to both languages in `src/i18n.ts`; the tests check the keys match.
- Record third-party code and assets in `CREDITS.md` and keep their licenses.
- Read `canvas/AGENTS.md` before editing Canvas data and keep its IDs stable.
- Keep the cover and catalog entry outside this folder. Do not copy
  `node_modules/` or `dist/` into the example.

## Cover

`?cover` stages the frame used as the example's cover: level 39 with the routes
to the bulbs nearest the middle fixed, the current dots held still, the board
larger than the frame on the right, the game's name and a lit bulb on the left,
and no other interface. It sets `data-cover-ready` on `<html>`;
the examples repository's `scripts/capture-cover.mjs` takes the screenshot.
Change `src/cover.ts` to change the cover.

## Browser checks

Check turning pieces, undo, restart, hints, winning, level selection, language
and settings at desktop and phone sizes. In development, `?playtest=1&level=11`
opens any level without saving; `window.__OHMYGAME_PLAYTEST__.snapshot()`
returns the game state and each cell's screen position, and `reset()` restarts
the level. These hooks are left out of production builds.

Tests check that every board is generated the same way each time, forms a
tree whose tips are the bulbs, starts unlit, and can be won with the reference
moves; they also cover hints, scoring, saves, both languages and the Canvas.
