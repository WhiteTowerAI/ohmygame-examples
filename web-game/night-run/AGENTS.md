# Night Run — Agent Guide

## Overview
A 3D rain-soaked synthwave arcade truck racer built with PixiJS v8, `@pixi/3d`, and TypeScript. Supports immediate single-player races against three built-in AI drivers as well as browser-hosted multiplayer rooms.

## Commands
- `npm run dev` — Start the Vite dev server.
- `npm run build` — Typecheck and produce a relative-path (`base: './'`) static production bundle in `dist/`.

## Architecture
- `src/` — Core 3D rendering, truck physics/drifting, track spline & AI bots, procedural rain/neon shaders, audio, and UI HUD.
- `public/` — 3D models, textures, and audio assets.
- `vite.config.ts` — Configured with `base: './'` and browser shims for in-tab Colyseus room hosting.
