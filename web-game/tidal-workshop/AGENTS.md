# Tidal Workshop: Agent Guide

A standalone Phaser 3 arcade game. Steer a salvage tug around a harbor, hook
floating salvage onto a tow line and unload it at the workshop pier before low
tide. Sandbars rise as the tide falls; ferries cross from the third tide. A
season is six 90-second tides, each with a quota, and the workshop sells
upgrades between tides. English and Chinese; the language follows `?lang=`,
then the saved choice, then the browser.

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
| Numbers: bay size, quotas, salvage, upgrades | `src/game/rules.ts` |
| One tide: tug, tow line, salvage, rocks, sandbars, ferries, events | `src/game/tide.ts` |
| Season: tides, quotas, coins, upgrades | `src/game/season.ts` |
| Automatic pilot (title screen and tests) | `src/game/pilot.ts` |
| Seeded randomness | `src/game/rng.ts` |
| Saved season, settings and records | `src/game/save.ts` |
| The bay in Phaser: fitting, turning on tall screens, input, effects | `src/stage.ts` |
| HUD, title, workshop, results, dialogs | `src/main.ts`, `src/style.css` |
| Artwork and its imports | `src/art/`, `src/art.ts` |
| Fonts | `src/fonts.css`, `src/fonts/` |
| English and Chinese text | `src/i18n.ts` |
| Synthesized sound effects | `src/audio.ts` |
| Cover staging | `src/cover.ts` |
| Design document | `canvas/` |
| Tests | `tests/` |

## Editing rules

- `tide.ts` holds every rule and never touches the DOM or Phaser. `step()`
  advances a fixed time step and returns events; `stage.ts` draws the state
  and plays effects, and `main.ts` turns events into HUD, banners and sound.
  Add a new effect as an event, not as view logic.
- The bay is always 1600 × 1000 units with the pier on the left. `stage.ts`
  scales it to fit and turns it a quarter on tall screens; text and floating
  numbers live in an unturned overlay. Use `toWorld()` and `toScreen()`.
- A tide is deterministic from its seed and the controls. Seasons are saved
  only between tides. Changing the shape of `Season` needs a new `SAVE_KEY` or
  a migration in `save.ts`; say so in the PR. The old idle game's
  `tidal-workshop-save-v1` is left untouched.
- Balance: `tests/tide.test.ts` expects the autopilot to meet the first quota
  on most seeds. Quotas and prices are in `rules.ts`; a human steers worse
  than the autopilot, so keep quotas well under what it delivers.
- The look is a sunny harbor: cream plaques with dark teal outlines, red and
  teal buttons that press down, parchment panels in a teal frame. Colours are
  the custom properties at the top of `src/style.css`.
- New art should match the existing sheets: generate on a flat magenta
  background, key it out, trim it, save WebP in `src/art/`, import it in
  `src/art.ts` and list it in `CREDITS.md`. Bay objects are seen straight
  from above; boats point right. Never paint text or numbers into images.
- Add text to both languages in `src/i18n.ts`; the tests check the keys match.
- Record third-party code and assets in `CREDITS.md` and keep their licenses.
- Read `canvas/AGENTS.md` before editing Canvas data and keep its IDs stable.
- Keep the cover and catalog entry outside this folder. Do not copy
  `node_modules/` or `dist/` into the example.

## Cover

`?cover` stages the frame used as the example's cover: a close-up of the tug
heading home with six items in tow between a dry sandbar and rocks, with no
HUD and the game's name on the left. `FOCUS` in `src/cover.ts` picks the part
of the bay to show. It sets `data-cover-ready` on `<html>`; the examples
repository's `scripts/capture-cover.mjs` takes the screenshot. Change
`src/cover.ts` to change the cover.

## Browser checks

Check steering with the mouse, touch and keys, hooking and unloading, a full
line, snapping on rocks and sandbars, bumps with and without bumpers, ferries,
low tide, the results, the workshop, losing and winning a season, pause,
settings and language at desktop and phone sizes (phones turn the bay). In
development, `window.__OHMYGAME_PLAYTEST__` exposes `screen`, `season`, `tide`
(change it directly), `stage` (set `stage.scene.autopilot = true` to let the
pilot sail) and `endTide()`. These hooks are left out of production builds.

Tests cover determinism, the autopilot on many seeds, chain value, tow
capacity, unloading, snapping, bumps and bumpers, sandbars, ferries, the
season, saves, both languages, artwork files and the Canvas.
