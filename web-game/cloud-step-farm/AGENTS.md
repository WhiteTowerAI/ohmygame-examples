# Cloud Step Farm: Agent Guide

A top-down pixel-art idle farming game in a single `index.html`: plant crops,
let the Sprouts water, weed and harvest them, sell the harvest, and work
through a chain of five delivery goals. The interface defaults to Chinese and
switches to English with the 中 / EN button.

## Run and check

There is no build step and no dependency. Open `index.html` in a browser, or
serve the folder with any static server. Nothing outside this folder is
needed, and the page makes no network requests.

## Code map

`index.html` holds the CSS (`<style>`), the DOM for the HUD, toolbar and
dialogs, and one `<script>` split into numbered sections:

| Section | What it holds |
| --- | --- |
| 1. I18N | `I18N.zh` / `I18N.en` strings and `t(key, vars)`; `currentLang` is kept in `localStorage.lang` |
| 2. Game constants | Map size, tile kinds, `CROPS`, `GOALS`, `DECORS`, costs, warehouse and crafter tiles, Sprout palettes |
| 3. WebAudio synthesizer | `SFX`: every sound effect and the rain ambience, synthesized in code |
| 4. Sprite generator | `buildSprites()` draws every pixel sprite into offscreen canvases (`SPRITES`) |
| 5. World state | The game state `G`, tile helpers and `resetGame()` |
| 6. Static world cache | `rebuildWorldCache()` draws cobbles, soil, borders and the forest once |
| 7. Gameplay actions | Planting, hoeing, chopping, decor, hand-in, selling, crafting, toasts and particles |
| 8. Simulation | Sprout task AI, crop growth, weeds, weather, crows and ambient animals |
| 9. Renderer | Draws a low-resolution frame and scales it up without smoothing |
| 10. UI sync | `updateHUD()`, the goal card, toolbar state and the Bar view |
| 11. Input | Mouse, drag, wheel zoom and keys 1–6 |
| 12. DOM buttons | Language, speed, sound, view and restart buttons |
| 13. `window.GAME` | Test interface (below) |
| 14. Main loop | `buildSprites()`, `resetGame()` and the `requestAnimationFrame` loop |

## Conventions

- Every visible string goes through `t()` with an entry in both `I18N.zh` and
  `I18N.en`, including `title` and `aria-label` attributes and canvas text.
  Switching language must update everything on screen at once.
- Art and sound are generated in code. Add new sprites in `buildSprites()` and
  new sounds to `SFX`, rather than loading image or audio files.
- Balance lives in the constants of section 2. Change costs, grow times and
  goals there.
- Progress is not saved. Only the language preference is stored.

## Test interface

`window.GAME` lets a script drive and inspect the game: `state`, `selectTool`,
`setSeed`, `toolPos`, `uiPos`, `tileToScreen`, `find`, `fellaPos`, `handIn`,
`sellAll`, `craft`, `setSpeed`, `setView` and `restart`. Keep it working when
you change the game, and prefer real mouse input through the positions it
returns when you playtest.
