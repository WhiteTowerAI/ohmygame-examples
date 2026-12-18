# Chess 3D: Agent Guide

An immersive 3D chess game adapted from Nayeem Ahmed's MIT-licensed **Chess-3D**
and engineered to run 100% offline inside OhMyGame. Bundles the original
sculpted 3D chess piece meshes (`public/models/chess-pieces.glb`, 268 KB) and
Poly Haven `forest_slope_1k.hdr` panoramic lighting (`public/hdri/`, 1.82 MB)
for crystal glassmorphic, metallic, marble, and wooden pieces, paired with a
built-in MIT tactical chess AI & post-game accuracy analyzer, local 2-player
mode, interactive tactical puzzles & tutorials, and `@ohmygame/game-sdk` cloud
saves & leaderboards.

## Run

```sh
npm install
npm run dev      # Vite dev server
npm run build    # tsc -b && vite build -> dist/ (includes dist/manifest.json)
```

Click or drag pieces to move, right-click or drag empty space to orbit the 3D
camera, press `H` for AI move hints, `T` to highlight attacked squares, `←` /
`→` to undo or redo moves, `S` / `L` to save or load across 5 cloud-synced
slots, `P` to collapse or expand the control panel, and `R` to reset the board.

## Module map

| Area | Files | Change here to... |
| --- | --- | --- |
| Entry & app shell | `index.html`, `src/main.tsx`, `src/App.tsx`, `src/components/Game.tsx` | edit the glassmorphic HUD panels, clocks, evaluation bar, promotion modal, or keyboard shortcuts |
| 3D board, sculpted pieces & HDR environment | `src/components/Scene.tsx`, `src/components/Board.tsx`, `src/components/Piece.tsx`, `public/models/chess-pieces.glb`, `public/hdri/forest_slope_1k.hdr` | customize the 4 PBR material themes (`glass`, `metal`, `marble`, `wood`), local HDR lighting, camera angle, or move/capture animations |
| Chess state, tactical AI & post-game analysis | `src/hooks/useChessGame.ts`, `src/workers/chessEngine.worker.ts`, `src/components/GameAnalysis.tsx`, `src/data/openings.ts` | tune AI search depth, PeSTO piece-square evaluation, opening book repertoire, centipawn-loss move classification, or ECO opening coach |
| Puzzles & interactive tutorial | `src/components/TrainingMenu.tsx`, `src/components/PuzzleMode.tsx`, `src/components/TutorialMode.tsx`, `src/hooks/usePuzzle.ts`, `src/hooks/useTutorial.ts`, `src/data/puzzleData.ts`, `src/data/tutorialData.ts` | add tactical puzzles, filter themes (`mateIn1`, `fork`, `pin`, `sacrifice`), or edit step-by-step beginner lessons |
| Saves & PGN | `src/components/SaveLoadModal.tsx`, `src/components/PGNModal.tsx` | modify the 5 save slots or PGN import/export |
| OhMyGame Cloud SDK | `src/services/ohmygameBridge.ts`, `src/ohmygame/client.js`, `src/ohmygame/client.d.ts`, `src/ohmygame/AGENT_GUIDE.md`, `public/manifest.json` | customize cloud save keys (`profile.v1`, `saves.v1`), leaderboards (`chess.wins`, `chess.puzzles`), or OhMyGame account sign-in |

## Cover (`?cover`)

Opening the built site with `?cover&lang=en` mutes audio, hides floating HUD
panels, stages an Italian Game mid-game position with the sculpted glassmorphic
chess set under the local `forest_slope_1k.hdr` environment from a macro
three-quarter hero camera (`[3.95, 3.6, 5.45]`, `fov = 34`) with a cover-only
title overlay, waits for `scene.environment` and 16 settled WebGL frames, and
sets `<html data-cover-ready="true">` for `scripts/capture-cover.mjs`.

## Rules

- Keep `index.html` at the project root, source code in `src/`, and static
  assets (`public/manifest.json`, `public/models/chess-pieces.glb`,
  `public/hdri/forest_slope_1k.hdr`) in `public/` so OhMyGame's preview, SDK
  service, and example archiver work out of the box.
- Keep `base: './'` and `css.postcss.plugins: []` in `vite.config.ts` (plus
  `postcss.config.cjs`) so builds work from any sub-path or user workspace.
- Keep all 3D models, HDR lighting textures, and AI workers 100% offline inside
  the project folder — never fetch external models or `.hdr` presets over the
  network at runtime.
- Record every third-party library, asset, or code port in `CREDITS.md` with its
  license.
