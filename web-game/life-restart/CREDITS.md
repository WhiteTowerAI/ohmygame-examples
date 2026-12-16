# Credits & Licenses

## Upstream Project
- **Project**: [VickScarlet/lifeRestart](https://github.com/VickScarlet/lifeRestart) (v3.0.0)
- **Author**: Vick Scarlet (`vick@syaro.io`) and contributors
- **License**: MIT License (see `LICENSE` in this directory)

## Adaptations in This Template
- Consolidated the upstream monorepo (`apps/web`, `packages/*`, `thirdparty/bili-toy`) into a single self-contained Vite + React + TypeScript project with local path aliases so it builds and runs directly with standard `npm install` / `npm run dev` / `npm run build`.
- Pre-compiled `packages/data/src/*.xlsx` tables into `packages/data/dist/*.ts` so no external spreadsheet transform CLI is required to build or run the template.
