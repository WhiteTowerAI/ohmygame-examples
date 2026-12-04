# Operation Ironhold: Agent Guide

A first-person shooter in a single `index.html`: clear ten hostiles from a
container yard within three minutes, with four weapons, aim down sights,
mantling and enemy AI that takes cover and flanks. Built on three.js r128.
Every texture, model and sound is generated at runtime. The interface is in
English.

## Run and check

There is no build step and no package manager. Open `index.html` in a desktop
browser, or serve the folder with any static server. three.js is loaded from
`vendor/three.min.js`; nothing outside this folder is needed, and the page
makes no network requests.

The game needs WebGL and Pointer Lock. Clicking the start screen locks the
pointer; `Esc` releases it and pauses. There is no touch input.

## Code map

`index.html` holds the CSS, the HUD and screen markup, and one `<script>` split
into numbered sections. Search for the section title to find it.

| Section | What it holds |
| --- | --- |
| 1. Audio | Procedural Web Audio: weapons, impacts, footsteps, ambience, reverb |
| 2. Renderer / scene / post FX | Renderer, render targets and the single composite pass (bloom, grading, damage tint) |
| 3. Procedural textures | Canvas-painted concrete, steel, wood, rust, brick, container markings |
| 4. Lighting + sky | Sun, shadows and the per-fragment sky shader |
| 5. World / map | The 60×60 warehouse district: containers, buildings, props, instanced scenery |
| 6. World queries | Collision, ground and ceiling queries (`blocked`, `groundAt`) |
| 7. FX pools | Pooled tracers, decals, particles, shell casings and sprites |
| 8. Viewmodels | Weapons and gloved hands built from primitives, with `adsPos` sight alignment |
| 9. Weapon definitions | `WEAPONS`: magazines, fire rate, spread, recoil, zoom |
| 10. Enemies | Enemy models, spawn points and the `enemies` list |
| 11. Player + game state | `player` and the round state `G` |
| 12. HUD | Health, armor, ammo, minimap, crosshair canvas |
| 13. Input | Keyboard, mouse, pointer lock |
| 14. Shooting | Hitscan, pellets, headshots, impacts |
| 15. Player damage | Armor absorption and damage feedback |
| 16. Enemy AI | Patrol, grid pathfinding, cover, flanking, the combat director |
| 17. Player update | Movement, crouch, sprint, jump, double jump, mantle |
| 18. Viewmodel animation | Sway, bob, reload and ADS dolly |
| 19. Game flow | `startGame()`, `endGame(win)` and the report screen |
| 20. Resize | Viewport and render target sizing |
| 21. Main loop | Per-frame update and render, dynamic resolution scaling |

## Conventions

Read "Implementation notes" in `README.md` before changing rendering, materials,
the sky or a viewmodel. In short:

- Keep material `metalness` low; there is no environment map, so metals render
  black.
- New materials need `convertSRGBToLinear()` like the others (`linearizeMats()`),
  because the composite shader does its own gamma encode.
- Post effects belong in the existing composite pass; r128 has no
  `EffectComposer`.
- Moving a weapon's sight means updating its `adsPos`.
- Solid boxes are walkable by default; `groundAt()` reads `groundMesh`.
- Keep the game free of image, audio and model files: generate new art in code
  and new sounds with Web Audio. Do not load scripts from a CDN.

## Testing

`tools/test-harness.js` and `tools/autoplay-bot.js` are development tools that
`index.html` never loads. Inject them into a running page (for example through
the DevTools console or a browser automation tool) to run collision audits,
weapon accuracy and hit tests, map boundary probes, and an AI bot that plays
full rounds.

`PROMPTS.md` records the prompts the original game was built from.
