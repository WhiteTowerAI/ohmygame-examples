# Night Run · 霓虹夜驰

A 3D rain-soaked synthwave arcade truck drift racer and custom circuit forge built with **[PixiJS v8](https://pixijs.com)**, **[`@pixi/3d`](https://github.com/pixijs/3d)**, **[`crashcat`](https://github.com/isaac-mason/crashcat)**, and **[`@pmndrs/klipp`](https://www.npmjs.com/package/@pmndrs/klipp)**, integrated with **`@ohmygame/game-sdk`** for cloud saves and global time-trial leaderboards in **Chinese (`简体中文`)** and **English (`EN`)**.

## Highlights

- **Quick Race (`快速竞速`)**: Race and drift against three AI drivers under wet-road screen-space reflections, dynamic floodlights, volumetric headlight beams, GPU-lit rain, and live-synthesized WebAudio synthwave music. Time your throttle on `GO` for a launch boost, and hold drifts to charge an **Ultra Boost**.
- **14×9 Track Forge (`赛道工坊`)**: Draw, extend, and reshape closed circuits directly on a 14×9 grid with 200-step undo/redo, one-click start-straight repair, compact share codes (`?track=CODE`), and background Web Worker **CMA-ES** AI racing-line optimization so AI bots learn fast lines on every custom track you build.
- **Garage & Laps (`车库与赛制`)**: Customize your driver name, race distance (`1 / 2 / 3 / 5` laps), and 4 truck liveries.
- **Cloud Saves & Leaderboards (`云端排行榜`)**: Sync custom tracks and personal bests via `@ohmygame/game-sdk` storage, and compete on official Night Run 3-lap total (`nightrun.base_3laps_ms`) and fastest single-lap (`nightrun.base_lap_ms`) leaderboards.

## Development

```sh
npm install
npm run dev            # http://localhost:5350
npm run build          # tsc --noEmit && vite build -> dist/
npm run check:scripts  # typecheck Node verification suites
```

### Verification Suites

```sh
node --import tsx scripts/editor/doc.test.ts
node --import tsx scripts/venue/check-plans.ts 50
node --import tsx scripts/bots/verify-base.ts
node --import tsx scripts/bots/verify-base.ts --codes
```

### Useful URL Flags

- `?lang=zh` / `?lang=en` — Force initial UI language (`中文 / EN` toggle is also available on the title screen).
- `?solo` / `?race` — Jump straight into a quick race.
- `?editor` — Open directly in the 14×9 track editor.
- `?leaderboard` — Open directly on the cloud leaderboard screen.
- `?track=CODE&tn=NAME` — Load and preview a custom shared circuit code.
- `?cover` — Stage a clean 1280×720 live 3D attract-race frame for `scripts/capture-cover.mjs`.

## Credits & License

Source code in this folder is MIT licensed ([`LICENSE`](LICENSE)). Third-party 3D models, audio, and fonts use CC0, MIT, and SIL OFL 1.1 licenses — see [`CREDITS.md`](CREDITS.md) for full attribution.
