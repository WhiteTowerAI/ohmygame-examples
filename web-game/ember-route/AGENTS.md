# Ember Route: Agent Guide

A standalone Phaser 3 deckbuilder. The Stoker carries a furnace along a ten-stop
rail line: every card adds heat, attacks hit harder while the furnace is
Blazing (7 or more), and once a turn Vent turns all heat into Steam that blocks
damage. Fights, three depots and the Cold Engine at the end. English and
Chinese; the language follows `?lang=`, then the saved choice, then the browser.

## Run and check

Requires Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
npm test
npm run build
```

The build writes a static site to `dist/` with relative URLs, the artwork, the
fonts and the licenses of the bundled code. Sounds are synthesized.

## Module map

| Area | Files |
| --- | --- |
| Cards as data | `src/game/cards.ts` |
| Foes, their move cycles and the route | `src/game/foes.ts` |
| Run and fight rules, events, seeded randomness | `src/game/journey.ts` |
| Saved run, settings and records | `src/game/save.ts` |
| Battlefield, characters and effects (Phaser) | `src/stage.ts` |
| Title, console, cards, screens, dialogs and event playback | `src/main.ts`, `src/style.css` |
| Artwork and its imports | `src/art/`, `src/art.ts` |
| Fonts | `src/fonts.css`, `src/fonts/` |
| English and Chinese text, card text built from data | `src/i18n.ts` |
| Synthesized sound effects | `src/audio.ts` |
| Cover staging | `src/cover.ts` |
| Design document | `canvas/` |
| Tests | `tests/` |

## Editing rules

- `journey.ts` holds every rule and never touches the DOM. Actions return a
  list of events; `main.ts` plays them out (numbers, hits, steam) and then
  repaints from the run. Add a new effect as an event, not as UI logic.
- Card text comes from the card's numbers in `cardLines()`. Change a card in
  `cards.ts` and its text follows; add a new text part to both languages.
- Randomness uses the generator saved in the run, so a run continues the same
  way after reloading. Changing the shape of `Run` needs a new `SAVE_KEY` or a
  migration in `save.ts`; say so in the PR.
- Balance changes: `tests/journey.test.ts` runs a simple player through forty
  seeds and expects some losses. Keep the route beatable but not free.
- The look is a rail platform at night: iron panels with brass trim, ember and
  steam buttons that press down, riveted card frames, a porthole heat gauge.
  Colours are the custom properties at the top of `src/style.css`.
- New art should match the existing sheets: generate on a flat magenta
  background, key it out, trim it, save WebP in `src/art/`, import it in
  `src/art.ts` and list it in `CREDITS.md`. Card art is 300×300; text and
  numbers are never painted into images.
- Add text to both languages in `src/i18n.ts`; the tests check the keys match.
- Record third-party code and assets in `CREDITS.md` and keep their licenses.
- Read `canvas/AGENTS.md` before editing Canvas data and keep its IDs stable.
- Keep the cover and catalog entry outside this folder. Do not copy
  `node_modules/` or `dist/` into the example.

## Cover

`?cover` stages the frame used as the example's cover: the Stoker, Blazing,
facing the Cold Engine, with the console, plates and buttons hidden and the
game's name on the left. Cover layout lives in `viewFor()` (`cover: true`) and
`src/stage.ts`. It sets `data-cover-ready` on `<html>`; the examples
repository's `scripts/capture-cover.mjs` takes the screenshot. Change
`src/cover.ts` to change the cover.

## Browser checks

Check playing cards with and without a target, the heat preview, Vent, End
turn, foes acting, rewards, depots, the boss, winning and losing, settings and
language at desktop and phone sizes. In development,
`window.__OHMYGAME_PLAYTEST__` exposes `snapshot()`, `journey()` (to change the
run directly), `render()` and `scene()`. These hooks are left out of
production builds.

Tests cover heat, Blazing, Vent and Steam, cooling, scalding, inhaling, Scorch,
the boss's fury, rewards, depots, many seeded runs, saves, both languages,
artwork files and the Canvas.
