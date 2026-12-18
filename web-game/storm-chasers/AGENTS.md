# Storm Chasers Island (四季追风岛): Agent Guide

A 3D WebGPU/WebGL four-season meteorological expedition and off-road time-trial
game adapted from Bruno Simon's MIT-licensed **Folio 2025**. Drive a physics-
driven 4x4 telemetry rover across a 13-sector island with live seasonal cycles,
snow accumulation, thunderstorms, destructible props, and roaming EF4 tornadoes,
backed by `@ohmygame/game-sdk` cloud leaderboards and cross-device saves.

## Run

```sh
npm install
npm run dev      # Vite dev server
npm run build    # vite build -> dist/ (includes dist/manifest.json)
```

Drive with `WASD` or arrow keys, boost with `Shift`, brake with `Ctrl` / `B`,
jump with `Space`, interact with `Enter`, deploy expedition contracts with `C`,
toggle an EF4 tornado with `V`, plant a field beacon with `T`, and open the
fast-travel map with `M`.

## Module map

| Area | Files | Change here to... |
| --- | --- | --- |
| Entry & bootstrap | `index.html`, `src/index.js`, `src/Game/Game.js` | change page shell, launch banner, asset manifest, or startup sequence |
| OhMyGame Cloud SDK | `src/Game/OhMyGameBridge.js`, `src/ohmygame/client.js`, `src/ohmygame/AGENT_GUIDE.md`, `public/manifest.json` | customize cloud save keys (`profile.v1`, `records.v1`), lap leaderboards (`circuit.dry_ms`, `circuit.storm_ms`, `expedition.score`), or account sign-in |
| Expedition missions & HUD | `src/Game/ExpeditionManager.js`, `src/data/projects.js`, `src/data/lab.js` | add contracts, tune EF4 tornado core sampling (`5.5m–22m`), edit seasonal beacon routes, bilingual EN/ZH HUD, or `?cover` hero staging |
| Circuit racing & 3D leaderboard | `src/Game/World/Areas/CircuitArea.js` | adjust Dry / Storm track physics overrides, checkpoints, 3D stone monument rendering, or lap submission |
| Dynamic weather & seasons | `src/Game/Weather.js`, `src/Game/Tornado.js`, `src/Game/Cycles/` | tune snow/rain thresholds, wind forces, tornado pull impulses, or day/year keyframes |
| Vehicle physics & TSL coats | `src/Game/Physics/PhysicsVehicle.js`, `src/Game/World/VisualVehicle.js`, `src/Game/Achievements.js` | tune suspension/handling or edit the 6 unlockable TSL node-shader vehicle paints (`red`, `orange`, `white`, `black`, `flames`, `abyssal`) |
| Diegetic 3D world stations | `src/Game/World/Areas/`, `src/Game/World/Whispers.js` | modify the 3D Contracts Forge, Climate Lab pulley scroller, Field Ops Plaza, Chrono Tower, or persistent field beacons |

## Cover (`?cover`)

Opening the built site with `?cover&lang=en` mutes audio, skips the intro ring,
equips the custom TSL `flames` expedition coat, stages an active cyan EF4
tornado with its 3D telemetry ring in golden-hour coastal storm lighting, snaps
the `fov=25` cinematic camera (`progress = 1`, `cheapDOFPass = 0`) with a
cover-only hero title overlay, waits 14 rendered frames for KTX2 textures and
TSL shaders to settle, and sets `<html data-cover-ready="true">` for
`scripts/capture-cover.mjs`.

## Rules

- Keep `index.html` at the project root, source code in `src/`, and static
  assets in `public/` (`public/manifest.json`) so OhMyGame's preview, SDK
  service (`src/ohmygame/client.js`), and example archiver recognize the game
  out of the box.
- Keep `base: './'` and `css.postcss.plugins: []` in `vite.config.js` (plus
  `postcss.config.cjs`) so builds work from any sub-path or user folder without
  inheriting stray parent PostCSS configs.
- Keep total packed size under 100 MB by shipping compressed `*-compressed.glb`
  (Draco/Meshopt), `.ktx` (Basis/KTX2), `.webp`, `.woff2`, and `.mp3` assets.
- Record every third-party asset or code port in `CREDITS.md` with its source
  and license.
