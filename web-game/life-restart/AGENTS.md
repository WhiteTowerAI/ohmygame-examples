# Life Restart (人生重开模拟器) — Agent Guide

## Overview
A standalone React + TypeScript + Vite web game template adapted from [VickScarlet/lifeRestart](https://github.com/VickScarlet/lifeRestart) (v3). Players pick talents, allocate initial attributes (颜值 CHR, 智力 INT, 体质 STR, 家境 MNY), and watch a year-by-year procedural life simulation unfold with branching events, rarity grades, celebrity mode, and 165 achievements.

## Commands
- `npm install` — Install dependencies.
- `npm run dev` — Start the Vite development server.
- `npm run build` — Build the production static bundle into `dist/` (uses relative `base: './'`).
- `npm run preview` — Preview the production build locally.

## Architecture
- `index.html` & `src/` — React 19 UI (`Game.tsx`, `containers/` for Home, Mode, Pick, Chara, Alloc, Play, Summary, Achv, Thanks, plus Jotai state and `localStorage` persistence).
- `packages/core/` — Pure simulation engine (`game.ts`, `state.ts`, `talent.ts`, `event.ts`, `character.ts`, `achievement.ts`).
- `packages/condition/` — Boolean expression parser & evaluator for event/talent/achievement triggers.
- `packages/hooks/` — Jotai atoms and React hooks bridging `@remake/core` to UI.
- `packages/data/` — Pre-compiled TypeScript data maps in `packages/data/dist/` (`achievement.ts`, `age.ts`, `character.ts`, `event.ts`, `talent.ts`, `specialthanks.ts`) generated from `packages/data/src/*.xlsx`, plus display metadata in `packages/data/etc/display.ts`.
- `packages/vitex/` — Utility helpers (`RNG`, weighted random selection, formatting).
- `thirdparty/bili-toy/` — Storage adapter helper used by `src/storage/`.

## Conventions
- Keep all internal package aliases in `vite.config.ts` and `tsconfig.json` self-contained within this folder.
- Keep `css: { postcss: { plugins: [] } }` in `vite.config.ts` so Vite does not traverse outside the example directory.
- When editing gameplay data (talents, events, ages, achievements, characters), update the corresponding files in `packages/data/dist/` (or regenerate them from `packages/data/src/*.xlsx`) and verify with `npm run build`.
