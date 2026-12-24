# BrowserQuest: Agent Guide

A 2D pixel-art HTML5 action RPG adapted from Mozilla's BrowserQuest to run
purely as a static single-player web game with an in-browser local world server
(`js/gameclient.js`). Original pixel art and audio assets are preserved.

## Run

Serve the folder statically over HTTP and open `index.html`. Enter a character
name and click Play to spawn in the village, explore the map, talk to NPCs,
open chests, fight monsters, and collect better weapons and armor.

## Module map

| Area | Files | Change here to... |
| --- | --- | --- |
| Entry & UI shell | `index.html`, `css/`, `js/app.js`, `js/main.js` | change HUD, title screen, or controls |
| In-browser world server | `js/gameclient.js` | tune combat formulas, drops, respawns, or reconnect to a real WebSocket server |
| Core game loop & rendering | `js/game.js`, `js/renderer.js`, `js/camera.js`, `js/map.js` | adjust rendering, pathfinding, or camera |
| Entities & types | `shared/js/gametypes.js`, `js/mobs.js`, `js/npcs.js`, `js/items.js` | add monsters, NPC dialogues, or gear |
| World data | `maps/world_client.json`, `maps/world_server.json` | edit map tiles, spawns, roaming zones, and chests |
| Art & audio | `img/`, `sprites/`, `audio/`, `fonts/` | replace pixel sprites, tilesheets, or sound effects |

## Rules

- Keep all asset and map paths relative so the game runs from any sub-path.
- Record any third-party asset changes in `CREDITS.md`.
