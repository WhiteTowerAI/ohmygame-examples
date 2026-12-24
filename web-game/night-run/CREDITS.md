# Credits & Licenses

Night Run (`web-game/night-run`) is adapted for OhMyGame from the open-source **Night Run** game in [`pixijs/open-games`](https://github.com/pixijs/open-games) (MIT License, see [`LICENSE`](LICENSE)), originally inspired by [`mrdoob/Starter-Kit-Racing`](https://github.com/mrdoob/Starter-Kit-Racing) (MIT License). Third-party collaboration logos (`colyseus-logo.glb`, `pixijs-logo.glb`, `collab.svg`) and external signalling dependencies were removed, and `@ohmygame/game-sdk` cloud saves, leaderboards, and Chinese/English localization were added.

## 3D Models & Audio
- **Trucks, Track Pieces, Scenery glTF Models & Engine/Skid/Impact Sounds** (`public/racing/`) — From [Kenney's Starter Kit Racing](https://github.com/KenneyNL/Starter-Kit-Racing). Assets by [Kenney](https://kenney.nl/) under **CC0 1.0 Universal**; starter kit code under **MIT License** (`public/licenses/starter-kit-racing.txt`).
- **Music & UI Sound Effects** (`src/music/`, `src/ui/sfx.ts`) — Procedurally synthesized at runtime via Web Audio API (MIT License).
- **2D Interface & HUD Artwork** (`src/ui/art/`) — Procedurally generated SVG vector plates rasterized at runtime (MIT License).

## Fonts
- **Big Shoulders Display** (`public/fonts/big-shoulders-display-latin.woff2`) — Copyright Patric King & contributors, licensed under the **SIL Open Font License 1.1** (`public/fonts/OFL-BigShouldersDisplay.txt`).
- **Kanit** (`public/fonts/kanit-*-latin.woff2`) — Copyright Cadson Demak, licensed under the **SIL Open Font License 1.1** (`public/fonts/OFL-Kanit.txt`).

## Runtime Libraries
- [`pixi.js`](https://pixijs.com/) — MIT License
- [`@pixi/3d`](https://github.com/pixijs/3d) — MIT License
- [`@pmndrs/klipp`](https://www.npmjs.com/package/@pmndrs/klipp) — MIT License
- [`crashcat`](https://github.com/isaac-mason/crashcat) — MIT License
- [`gsap`](https://gsap.com/) — Standard "No Charge" GreenSock License
- `@ohmygame/game-sdk` (`src/ohmygame/client.js`) — Bundled local runtime client for OhMyGame platform services (Apache-2.0)
