# Voxel Vanguard: Agent Guide

A voxel Three Kingdoms action game (一騎當千): one officer against hundreds of
soldiers, with combo strings, charge attacks, an Ultimate (奧義) special, story
chapters, ranked trials and free battle. Three.js r186, plain ES modules, no
build step. Screen text is Chinese with English alongside.

## Run and check

There is no package manager and no build. ES modules don't load from
`file://`, so serve the folder with any static server and open `index.html`.
`index.html` maps `three` and `three/addons/` to `vendor/three/` with an import
map; nothing outside this folder is needed, and the game makes no network
requests. Requires WebGL2.

URL options jump straight into a battle, which is the fastest way to check a
change: `?go=free&char=zhaoyun&map=changban`, `?go=story&char=guanyu&ch=hulao`,
`?go=trial&char=lubu&ch=slay`. `?enemies=N` sets the crowd size, `?hq` pins
full quality. See `README.md` for every option.

Simulation checks run in Node 22.15+ without a browser (see "Checks" in
`README.md`). Run the ones that cover what you changed:

```sh
node checks/campaign.mjs
node checks/trials.mjs
node checks/campaign-walk.mjs
node checks/shared-originality.mjs
node src/chars/check.mjs
node src/world/changban.check.mjs
```

`node checks/trials-bot.mjs` is a balance probe, not a pass/fail test: its
simple bots lose The Gauntlet with some officers, so it exits with an error in
the original game too. Compare its JSON before and after a balance change.

## Code map

| Folder | What it holds |
| --- | --- |
| `index.html` | Entry point, import map and screen CSS (HUD, menus, title) |
| `src/main.js` | Boot, screen flow, battle reset and the fixed 60 Hz loop |
| `src/core/` | Input, events, RNG, difficulty, records and unlocks |
| `src/chars/` | Officer registry (`index.js`: names, bios, lines, Ultimate names), playable kits, models and NPC boss kits |
| `src/hero/` | Shared rig, locomotion, animation and the combo state machine |
| `src/combat/` | Hit detection, damage and projectiles |
| `src/crowd/` | Soldier simulation, armies and instanced rendering |
| `src/actors/` | Boss and allied hero NPCs, healing pickups |
| `src/musou/` | The Ultimate: gauge, shared simulation, scripted sequences and presentation |
| `src/story/` | Chapter and trial data, objective director, prologue and results |
| `src/world/` | The four maps, terrain, set pieces, sky and scenery |
| `src/ui/` | Title, officer select, loading, HUD, menus and the brush font |
| `src/camera/` | Camera control and occlusion |
| `src/vfx/` | Combat effects and arrows |
| `src/post/` | Post-processing and adaptive MSAA |
| `src/audio/` | Procedural battle audio and sound bank |
| `vendor/three/` | Three.js r186 and the few addons used (bloom pass, shaders) |
| `checks/` | Node regression scripts and simulation probes |

Simulation and presentation are separate: gameplay advances in fixed 60 Hz
steps, and render modules only read simulation state. Officers share the
hero and combat code through kits; story chapters and trials share one
data-driven objective director.

## Conventions

- The special attack is shown to players as 奧義 / Ultimate. In code it is
  still called `musou` (the `src/musou/` folder, `hero.musou`, `musou:*`
  events, `MUSOU` timings). Keep the code names; use 奧義 / Ultimate in any
  text players see.
- The game's name is Voxel Vanguard (一騎當千). Don't name it after an existing
  game series, and keep new player-facing text free of other games' names.
- Every screen line is Chinese with an English line or subtitle. Keep both when
  adding text.
- The HUD's brush font falls back to `src/ui/brush.woff2`, a subset of Yuji
  Boku with only the characters the HUD uses. When HUD text gains new CJK
  characters, re-subset it from the full font (SIL OFL 1.1, see
  `src/ui/brush.OFL.txt`) and keep every character already in it.
- All models are voxels built in code and all sound is synthesized; there are
  no image, model or audio files. Keep it that way.
- Keep the game logic deterministic in fixed steps so the checks and the
  trial bot stay reproducible.
