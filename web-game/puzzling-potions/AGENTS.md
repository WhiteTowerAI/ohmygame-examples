# Puzzling Potions — Agent Guide

## Overview
A 2D alchemy match-3 puzzle game built with PixiJS v8, Spine (`@esotericsoftware/spine-pixi-v8`), `@pixi/ui`, `@pixi/sound`, GSAP, and TypeScript. Swap adjacent potion ingredients to brew 4-in-a-row and 5-in-a-row special blasts and chase high-combo scores before time expires.

## Commands
- `npm run dev` — Start the Vite dev server.
- `npm run build` — Build a relative-path (`base: './'`) production bundle in `dist/` (uses pre-packed `public/assets/`).
- `npm run assets` — Re-pack spritesheets/Spine atlases from `raw-assets/` into `public/` via AssetPack when raw art changes.

## Architecture
- `src/screens/` — Preload, home, gameplay, and result screens.
- `src/match3/` — Match-3 board grid, swap/cascade resolver, special potion effects, and scoring timer.
- `raw-assets/` & `public/` — Source art/Spine skeletons/audio and AssetPack-compiled runtime bundles.
