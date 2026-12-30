<div align="center">

<h1>OhMyGame Examples</h1>

<p><b>Finished, playable example games to try and remix in <a href="https://github.com/WhiteTowerAI/ohmygame">OhMyGame</a>.</b></p>

<p>
  <a href="https://github.com/WhiteTowerAI/ohmygame"><img alt="OhMyGame" src="https://img.shields.io/badge/OhMyGame-19%20examples-111827?style=flat-square" /></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/license-Apache%202.0-blue?style=flat-square" /></a>
  <a href="https://discord.gg/TkrgvGQ2Zc"><img alt="Discord" src="https://img.shields.io/badge/discord-join-5865F2?style=flat-square&logo=discord&logoColor=white" /></a>
</p>

<p>
  <a href="https://github.com/WhiteTowerAI/ohmygame">OhMyGame</a> ·
  <a href="https://ohmygame.ai">Website</a> ·
  <a href="https://ohmygame.ai/docs/">Docs</a> ·
  <a href="https://ohmygame.ai/community/">Community Games</a>
</p>

</div>

19 self-contained web games spanning HTML5 Canvas, Three.js WebGPU, PixiJS v8,
Phaser, React Three Fiber, and Live2D visual novels.

<table>
  <tr>
    <td width="33%"><a href="web-game/suzu-no-ne"><img src="covers/suzu-no-ne.webp" alt="Under One Roof, Sound of Bells" width="100%" /></a></td>
    <td width="33%"><a href="web-game/storm-chasers"><img src="covers/storm-chasers.webp" alt="Storm Chasers Island" width="100%" /></a></td>
    <td width="33%"><a href="web-game/chess-3d"><img src="covers/chess-3d.webp" alt="Chess 3D" width="100%" /></a></td>
  </tr>
  <tr>
    <td align="center"><a href="web-game/suzu-no-ne">Under One Roof, Sound of Bells</a></td>
    <td align="center"><a href="web-game/storm-chasers">Storm Chasers Island</a></td>
    <td align="center"><a href="web-game/chess-3d">Chess 3D</a></td>
  </tr>
  <tr>
    <td width="33%"><a href="web-game/night-run"><img src="covers/night-run.webp" alt="Night Run" width="100%" /></a></td>
    <td width="33%"><a href="web-game/kuzushi"><img src="covers/kuzushi.webp" alt="KUZUSHI" width="100%" /></a></td>
    <td width="33%"><a href="web-game/ember-route"><img src="covers/ember-route.webp" alt="Ember Route" width="100%" /></a></td>
  </tr>
  <tr>
    <td align="center"><a href="web-game/night-run">Night Run</a></td>
    <td align="center"><a href="web-game/kuzushi">KUZUSHI</a></td>
    <td align="center"><a href="web-game/ember-route">Ember Route</a></td>
  </tr>
</table>

## Try or remix an example

Pick any example on OhMyGame's **Home** page to play it or start a new project
from it, or use the command line:

```sh
omg examples                                # list available examples
omg example play storm-chasers              # play locally before creating a project
omg new my-game --example storm-chasers     # copy into a new workspace to edit or remix
```

## Catalog (19)

| Example | Build | What it shows |
| --- | --- | --- |
| [Storm Chasers Island](web-game/storm-chasers) | Vite | A four-season 3D WebGPU/TSL meteorological expedition and off-road driving game (adapted from Folio 2025): intercept EF4 tornadoes, run blizzard & monsoon beacon relays, unlock 6 TSL vehicle coats, and compete on `@ohmygame/game-sdk` Dry & Storm Circuit leaderboards |
| [Chess 3D](web-game/chess-3d) | Vite | Glassmorphic 3D chess with sculpted pieces in panoramic forest HDR lighting, 4 physical material themes, tactical AI & post-game accuracy analysis, local 2-player, tactical puzzles, tutorials and `@ohmygame/game-sdk` cloud saves & leaderboards (React Three Fiber + TypeScript) |
| [The Evolution of Trust](web-game/evolution-of-trust) | Static | A hand-drawn interactive game-theory adventure with randomized NPC personalities, reputation events, `@ohmygame/game-sdk` online friend rooms (2-4 players) and sandbox mode |
| [BrowserQuest](web-game/browser-quest) | Static | A 2D pixel-art HTML5 Canvas action RPG with NPCs, chests, monsters, loot and a built-in single-player world server |
| [Life Restart](web-game/life-restart) | Vite | A Chinese pixel-art life simulator: draft three starting talents, walk from childhood to old age down a lantern-lit six-era pixel street, make crossroads choices across 1,700+ events and unlock 165 achievements |
| [KUZUSHI](web-game/kuzushi) | Vite | A sakuga-styled top-down high-speed action game with dash-cancels, precision parries, focus finishers and boss encounters (PixiJS 3D + Ritmo ECS) |
| [Night Run](web-game/night-run) | Vite | A rain-soaked 3D neon truck drift racer with AI rivals, a 14×9 custom track forge with CMA-ES AI racing-line solver, and `@ohmygame/game-sdk` cloud saves & leaderboards in Chinese and English (PixiJS 3D) |
| [Bubbo Bubbo](web-game/bubbo-bubbo) | Vite | A space arcade bubble shooter with wall ricochets, chain clears, bomb explosions and piercing lasers (PixiJS v8) |
| [Puzzling Potions](web-game/puzzling-potions) | Vite | A witch's alchemy match-3 puzzle game with 4-match and 5-match explosive potions, Spine animations and combo multipliers (PixiJS v8 + Spine) |
| [Operation Ironhold](web-game/operation-ironhold) | Static | An open-source first-person shooter built by an AI agent from five prompts: three.js, enemy AI with cover and flanking, all art and sound generated in code |
| [Voxel Vanguard](web-game/voxel-vanguard) | Static | An open-source voxel Three Kingdoms action game: seven officers, hundreds of instanced soldiers, story chapters, ranked trials and Node simulation checks |
| [Cloud Step Farm](web-game/cloud-step-farm) | Static | A Community game: pixel-art idle farming with Sprout helpers, weather, a goal chain and English/Chinese UI in one HTML file |
| [Toy Lanes](web-game/toy-lanes) | Static | A Community game: road drawing, car pathfinding and queuing, weekly upgrades and English/Chinese UI in one HTML file |
| [Circuit Craftsman](web-game/circuit-craftsman) | Vite | 40 circuit puzzles, Phaser boards, worker-based hints, local progress and English/Chinese UI |
| [Tidal Workshop](web-game/tidal-workshop) | Vite | Steer a salvage tug around the harbor, tow a growing line of salvage home before low tide, and upgrade the tug between tides (Phaser, TypeScript, Vite) |
| [Ember Route](web-game/ember-route) | Vite | A furnace deckbuilder: every card adds heat, hit hard while Blazing and vent into Steam across a ten-stop rail line to the Cold Engine (Phaser, TypeScript, Vite) |
| [Wetland Birdwatching](web-game/wetland-birdwatching) | Vite | Procedural Three.js wetland, bird AI that reacts to the player, a photo journal with guided onboarding |
| [Last Bus](web-game/last-bus) | Static | A 39-scene interactive film in Chinese with a story map and an in-game menu, plus the design canvas, storyboard and generation history behind it |
| [Under One Roof, Sound of Bells](web-game/suzu-no-ne) | Static | A 21-scene Japanese-Chinese bilingual visual novel (`ひとつ屋根の下、鈴の音`) with 5 Live2D characters, 12 day/dusk/night shrine & town scenes, 4 looping BGM tracks and 3 endings |

## How OhMyGame uses this repository

OhMyGame pins a commit of this repository in
[`packages/engine/src/project/examples/catalog.json`](https://github.com/WhiteTowerAI/ohmygame/blob/main/packages/engine/src/project/examples/catalog.json)
and ships only the catalog metadata and cover images (`covers/*.webp`) with the
engine. On first use, OhMyGame downloads verified archives from
`https://updates.ohmygame.ai/desktop/examples-v1/<commit>/` (for Vite games,
`omg example play` fetches only the pre-built `play` archive, while creating a
project fetches both source `files` and `play`), checks byte size and SHA-256,
and caches them under `<home>/examples/<commit>/`. Changes here reach users
after OhMyGame publishes archives for the new commit and updates its pinned
catalog.

> [!TIP]
> Testing changes locally? Set `examples.url` (`OMG_EXAMPLES_URL`) to a local
> checkout of this repository—or place it beside `ohmygame` as
> `../ohmygame-examples` when running `bun run dev`—to read `catalog.json`,
> covers, and game folders straight from disk.

[`catalog.json`](catalog.json) lists one entry per example:

| Field | Meaning |
| --- | --- |
| `id` | Stable kebab-case ID used by OhMyGame (`omg new <folder> --example <id>`) |
| `type` | Project type (`web-game`) |
| `name`, `description` | Shown when browsing examples in OhMyGame |
| `path` | Folder copied into the new project's workspace |
| `cover` | WebP cover (1280×720 recommended) kept outside `path` so it isn't copied into workspaces |

## Adding an example

1. Put the project in `web-game/<id>/`. It must run self-contained with all
   code, media, and runtime files inside its own folder.
   - **Built with Vite / bundler**: include `package.json` with `dev` and
     `build` scripts, where `build` outputs a static site to `dist/`.
   - **Static HTML (no build step)**: include `index.html` and no
     `package.json`.
2. Add an `AGENTS.md` inside the example folder mapping the codebase for coding
   agents, and document every third-party asset or code port with its license
   (see [the wetland example's credits](web-game/wetland-birdwatching/src/assets/CREDITS.md)).
3. Add a WebP cover (1280×720 recommended) to `covers/` and register the entry in
   [`catalog.json`](catalog.json). Covers should be real frames of the game, not
   separate artwork. If the game stages a cover frame under `?cover` (setting
   `data-cover-ready="true"` on `<html>`), capture it after building:

   ```sh
   (cd scripts && npm install && npx playwright install chromium)
   node scripts/capture-cover.mjs <id>
   ```

4. Validate locally before opening a pull request (CI runs the same checks):

   ```sh
   node scripts/check-catalog.mjs
   (cd web-game/<id> && npm ci && npm run build)   # for examples with package.json
   ```

## License

Original OhMyGame code and repository tooling are licensed under the
[Apache License 2.0](LICENSE). Adapted open-source games and third-party assets
inside `web-game/*` retain their own upstream licenses (such as MIT, MPL-2.0,
CC-BY-SA 3.0, CC0, and OFL-1.1), documented in each example's `LICENSE` and/or
`CREDITS.md` files.
