# Credits & Licenses

## Upstream Project
- **Project**: [VickScarlet/lifeRestart](https://github.com/VickScarlet/lifeRestart) (v3.0.0)
- **Author**: Vick Scarlet (`vick@syaro.io`) and contributors
- **License**: MIT License (see `LICENSE` in this directory)

## Fonts
- **Ark Pixel Font** (`TakWolf/ark-pixel-font` v2026.11.10, `10px` and `12px` Proportional & Monospaced WOFF2 + `12px` Supplement): SIL Open Font License 1.1 (see `src/styles/fonts/LICENSE-OFL.txt`).

## Adaptations in This Template
- Consolidated the upstream monorepo (`apps/web`, `packages/*`, `thirdparty/bili-toy`) into a single self-contained Vite + React + TypeScript project with local path aliases so it builds and runs directly with standard `npm install` / `npm run dev` / `npm run build`.
- Rebuilt the visual stage on a procedural WebGL2 2D normal-lit six-era pixel street (`src/pixelcore/`) with crisp offline Ark Pixel integer-grid typography and interactive crossroads dilemma choices.
- Pre-compiled `packages/data/src/*.xlsx` tables into `packages/data/dist/*.ts` so no external spreadsheet transform CLI is required to build or run the template.
