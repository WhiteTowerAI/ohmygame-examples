# OhMyGame Examples

Example projects that ship with [OhMyGame](https://github.com/WhiteTowerAI/ohmygame).
When you create a project from an example, OhMyGame copies the example's folder
into a new workspace. From there you can play it, change it, or ask the agent
to build on it.

| Example | Type | What it shows |
| --- | --- | --- |
| [Storm Chasers Island](web-game/storm-chasers) | Web Game | A four-season 3D WebGPU/TSL meteorological expedition and off-road driving game (adapted from Folio 2025): intercept EF4 tornadoes, run blizzard & monsoon beacon relays, unlock 6 TSL vehicle coats, and compete on `@ohmygame/game-sdk` Dry & Storm Circuit leaderboards |
| [Chess 3D](web-game/chess-3d) | Web Game | Glassmorphic 3D chess with sculpted pieces in panoramic forest HDR lighting, 4 physical material themes, tactical AI & post-game accuracy analysis, local 2-player, tactical puzzles, tutorials and `@ohmygame/game-sdk` cloud saves & leaderboards (React Three Fiber + TypeScript) |
| [The Evolution of Trust](web-game/evolution-of-trust) | Web Game | A hand-drawn interactive game-theory adventure with randomized NPC personalities, reputation events, `@ohmygame/game-sdk` online friend rooms (2-4 players) and sandbox mode |
| [BrowserQuest](web-game/browser-quest) | Web Game | A 2D pixel-art HTML5 Canvas action RPG with NPCs, chests, monsters, loot and a built-in single-player world server |
| [Life Restart](web-game/life-restart) | Web Game | A Chinese pixel-art life simulator: draft three starting talents, walk from childhood to old age down a lantern-lit six-era pixel street, make crossroads choices across 1,700+ events and unlock 165 achievements |
| [KUZUSHI](web-game/kuzushi) | Web Game | A sakuga-styled top-down high-speed action game with dash-cancels, precision parries, focus finishers and boss encounters (PixiJS 3D + Ritmo ECS) |
| [Night Run](web-game/night-run) | Web Game | A rain-soaked 3D neon truck drift racer with AI rivals, a 14×9 custom track forge with CMA-ES AI racing-line solver, and `@ohmygame/game-sdk` cloud saves & leaderboards in Chinese and English (PixiJS 3D) |
| [Bubbo Bubbo](web-game/bubbo-bubbo) | Web Game | A space arcade bubble shooter with wall ricochets, chain clears, bomb explosions and piercing lasers (PixiJS v8) |
| [Puzzling Potions](web-game/puzzling-potions) | Web Game | A witch's alchemy match-3 puzzle game with 4-match and 5-match explosive potions, Spine animations and combo multipliers (PixiJS v8 + Spine) |
| [Operation Ironhold](web-game/operation-ironhold) | Web Game | An open-source first-person shooter built by an AI agent from five prompts: three.js, enemy AI with cover and flanking, all art and sound generated in code |
| [Voxel Vanguard](web-game/voxel-vanguard) | Web Game | An open-source voxel Three Kingdoms action game: seven officers, hundreds of instanced soldiers, story chapters, ranked trials and Node simulation checks |
| [Cloud Step Farm](web-game/cloud-step-farm) | Web Game | A Community game: pixel-art idle farming with Sprout helpers, weather, a goal chain and English/Chinese UI in one HTML file |
| [Toy Lanes](web-game/toy-lanes) | Web Game | A Community game: road drawing, car pathfinding and queuing, weekly upgrades and English/Chinese UI in one HTML file |
| [Circuit Craftsman](web-game/circuit-craftsman) | Web Game | 40 circuit puzzles, Phaser boards, worker-based hints, local progress and English/Chinese UI |
| [Tidal Workshop](web-game/tidal-workshop) | Web Game | Incremental harbor economy, cargo shipping, automation, island expeditions and permanent voyage rewards |
| [Ember Route](web-game/ember-route) | Web Game | Roguelike deckbuilding, Heat and Vent combat, a branching twelve-floor route and seeded saves |
| [Wetland Birdwatching](web-game/wetland-birdwatching) | Web Game | Procedural Three.js wetland, bird AI that reacts to the player, a photo journal with guided onboarding |
| [Last Bus](web-game/last-bus) | Web Game | A 39-Scene interactive film in Chinese with a story map and an in-game menu, plus the design canvas, storyboard and generation history behind it |
| [Under One Roof, Sound of Bells](web-game/suzu-no-ne) | Web Game | A 21-scene Japanese-Chinese bilingual visual novel (`ひとつ屋根の下、鈴の音`) with 5 Live2D characters, 12 day/dusk/night shrine & town scenes, 4 looping BGM tracks and 3 endings |

## How OhMyGame uses this repository

OhMyGame pins a commit of this repository in its own `config/` folder. Its build
downloads that commit, checks it, and packages the examples listed in
[`catalog.json`](catalog.json) into the desktop app. Changes here reach users only
after OhMyGame updates the pinned commit.

`catalog.json` lists one entry per example:

| Field | Meaning |
| --- | --- |
| `id` | Stable kebab-case id, used by OhMyGame to refer to the example |
| `type` | OhMyGame project type: `web-game` |
| `name`, `description` | Shown when choosing an example |
| `path` | Folder copied into the new project's workspace |
| `cover` | Project cover, a WebP image kept outside `path` so it is not copied |

## Adding an example

1. Put the project in `<type>/<id>/`. It must run with nothing outside its own
   folder.
   - A web game needs a `package.json` with `dev` and `build` scripts, and
     `build` must write a static site to `dist/`.
   - A web game played as it is, such as Last Bus, needs an `index.html` and
     no `package.json`. A story like it keeps its runtime in `story/` and its
     flow in `graph.json`;
     media must live in the folder (`source.kind: "workspace"`), not in a
     user's Library.
2. Add an `AGENTS.md` that maps the code for an agent, and record every
   third-party asset or code port with its license (see
   [the wetland example's credits](web-game/wetland-birdwatching/src/assets/CREDITS.md)).
3. Add a WebP cover to `covers/` and an entry to `catalog.json`. A cover is a
   real 1280x720 frame of the game, not artwork. If the game stages one under
   `?cover` (it shows the frame and sets `data-cover-ready` on `<html>`),
   capture it after building the example:

   ```sh
   (cd scripts && npm install && npx playwright install chromium)
   node scripts/capture-cover.mjs <id>
   ```
4. Run `node scripts/check-catalog.mjs`, then `npm ci && npm run build` in the
   example folder. CI runs the same checks.

## License

Code in this repository is licensed under the [Apache License 2.0](LICENSE).
Assets inside each example keep their own licenses, listed in that example's
credits file.
