# Night Run (霓虹夜驰) — Agent Guide

## Overview
A 3D rain-soaked synthwave arcade truck drift racer and 14×9 custom track forge built with PixiJS v8, `@pixi/3d`, `crashcat`, `@pmndrs/klipp`, and TypeScript, with full Chinese (`简体中文`) and English (`EN`) UI support and `@ohmygame/game-sdk` integration.

## Key Features
- **Arcade Wet-Night Drift Racing**: 4-truck grid against 3 AI drivers with launch boost, drift-charge Ultra Boost, wet-road PBR reflections, dynamic floodlight pooling, volumetric headlight beams, GPU rain, and procedural WebAudio synthwave music.
- **14×9 Custom Track Forge (`赛道工坊`)**: Single-gesture loop drawing, reshaping, start-straight auto-fix, undo/redo history, shareable compact track codes (`?track=CODE`), and background Web Worker CMA-ES AI racing-line optimization (`src/race/line/`).
- **Garage & Laps (`车库与赛制`)**: Driver name customization, 1 / 2 / 3 / 5 lap race formats, and 4 truck paint liveries.
- **OhMyGame SDK (`src/services/ohmygameBridge.ts`)**: Cloud storage sync for driver profile, personal bests, and custom tracks (`profile.v1`, `tracks.v1`), plus global ascending-time leaderboards (`nightrun.base_3laps_ms` and `nightrun.base_lap_ms`).

## Commands
- `npm run dev` — Start the Vite dev server (`http://localhost:5350`).
- `npm run build` — Run `tsc --noEmit && vite build` to produce a relative-path (`base: './'`) bundle in `dist/`.
- `npm run check:scripts` — Typecheck Node verification scripts against `src/`.
- `node --import tsx scripts/editor/doc.test.ts` — Run track editor & Shuffle geometry tests.
- `node --import tsx scripts/venue/check-plans.ts 50` — Verify procedural floodlight, arch, crane, and scenery placement across 50 random circuits.
- `node --import tsx scripts/bots/verify-base.ts` — Verify deterministic physics and AI lap times against `scripts/bots/reference/base.json`.

## Architecture
- `src/main.ts` — Bootstraps PixiJS `Application`, `@pixi/3d` `View3D`, post-processing passes, assets, `Flow`, `window.__OHMYGAME_PLAYTEST__`, and `?cover` capture staging (`data-cover-ready="true"`).
- `src/Flow.ts` — Screen state machine, single-player `Session` orchestration, custom track library management, and `ohmygameBridge` hooks.
- `src/i18n.ts` — Live `zh` / `en` localization (`?lang=zh|en` or top-right `EN / 中文` toggle).
- `src/net/session.ts` & `src/net/schema.ts` — Pure TypeScript in-tab race session, pass-hysteresis ranking, lap validation, and pause clock (zero external networking dependencies).
- `src/services/ohmygameBridge.ts` & `src/ohmygame/` — Bundled `@ohmygame/game-sdk` client and cloud/leaderboard sync layer.
- `src/track/` & `src/ui/editor/` — Track code codec, procedural venue planner, and 14×9 interactive track editor.
- `src/look/` & `src/ui/hud/` — Night sky, floodlights, lens rain/bloom effects, and SVG-atlas race HUD.
