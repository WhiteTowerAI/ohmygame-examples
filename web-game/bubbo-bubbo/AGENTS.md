# Bubbo Bubbo — Agent Guide

## Overview
A 2D space bubble-shooter arcade game built with PixiJS v8, `@pixi/ui`, `@pixi/sound`, GSAP, and TypeScript. Aim and bounce colored bubbles off playfield walls to clear clusters of 3+ matching bubbles, trigger bomb & laser specials, and drop suspended clusters for bonus points.

## Commands
- `npm run dev` — Start the Vite dev server.
- `npm run build` — Build a relative-path (`base: './'`) production bundle in `dist/` (uses pre-packed `public/assets/`).
- `npm run assets` — Re-pack spritesheets/audio from `raw-assets/` into `public/` via AssetPack when raw art changes.

## Architecture
- `src/screens/` — Title screen, game screen, pause overlay, and results screen.
- `src/game/` — Hexagonal bubble grid, aiming trajectory physics, cannon controller, and special bubble logic.
- `raw-assets/` & `public/` — Source art/audio and AssetPack-compiled runtime bundles.
