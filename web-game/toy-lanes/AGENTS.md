# Toy Lanes: Agent Guide

A minimalist 2D traffic-planning game in a single `index.html`: draw roads so
cars from colored houses reach destinations of the same color, spend weekly
upgrades on bridges, roundabouts, traffic lights and motorways, and keep any
destination from overflowing. The interface switches between Chinese and
English with the 中 / EN button.

## Run and check

There is no build step and no dependency. Open `index.html` in a browser, or
serve the folder with any static server. Nothing outside this folder is
needed, and the page makes no network requests.

## Code map

`index.html` holds the CSS (`<style>`), the DOM for the HUD, inventory bar
and dialogs, and one `<script>` split into sections:

| Section | What it holds |
| --- | --- |
| I18N | `I18N` strings and `t(key)`; the language is kept in `localStorage.lang` |
| Audio | `AudioSys`: every sound effect and the background tone, synthesized in code |
| Constants & palette | `GRID_W` / `GRID_H`, the 8 directions `DIRS8`, color `PALETTE`, day length, pin limits and the overflow countdown |
| Game state | `state`: grid, roads, bridges, buildings, cars, inventory, time, modes and cache flags |
| Canvas & caches | Canvas setup, camera and cell/screen conversion |
| Map generation | `generateTerrain()`: river, bay and park of Block Bay |
| Buildings | Placing houses and destinations and their entrances |
| Road network | Adding, connecting and erasing roads, roundabouts, lights, bridges and motorways |
| Pathfinding | `findRoadPath()`: weighted shortest path over roads and motorways |
| Traffic | Car waypoints, dispatching, queuing at junctions and lights |
| Progression | Map growth, weekend upgrade cards, spawning and game over |
| Rendering | Offscreen terrain and road caches, then `render()` for buildings, pins, cars and motorways |
| UI & HUD | Score, clock, inventory bar, hints and dialogs |
| Input | Left-drag to draw, right-drag to erase, placing specials and motorways |
| Reset | `resetGame()` |
| `window.GAME` | Test interface (below) |
| Main loop | `updateSimulation(dt)` and `render()` on `requestAnimationFrame` |

## Conventions

- Every visible string goes through `t()` with an entry in both languages,
  including canvas labels, tooltips and `aria-label` attributes.
- Art and sound are drawn and synthesized in code; there are no image or audio
  files.
- The terrain and road layers are cached offscreen. After changing roads or
  terrain, set `state.terrainDirty` or `state.roadsDirty` so that cache is redrawn.
- Balance lives in the constants section: day length, pin limits and the
  overflow countdown.

## Test interface

`window.GAME` lets a script drive and inspect the game: `state`,
`cellToScreen`, `screenToCell`, `planRoute`, `motorwayPlan`, `junction`,
`uiPos`, `setSpeed`, `endWeek` and `restart`. Keep it working when you change
the game, and prefer real mouse input through the positions it returns when
you playtest.
