# Bruno Simon Folio 2019: Agent Guide

An interactive 3D driving playground built with Three.js, Cannon.js physics,
GLSL shaders, and Howler.js audio. Drive a toy jeep across a stylized low-poly
world, knock down bricks and bowling pins, jump ramps, and explore interactive
zones.

## Run

```sh
npm install
npm run dev      # Vite dev server
npm run build    # vite build -> dist/
```

Drive with arrow keys or WASD, boost with Shift, brake with Space, honk with H,
and reset the car with R.

## Module map

| Area | Files | Change here to... |
| --- | --- | --- |
| Entry & bootstrap | `src/index.html`, `src/index.js`, `src/javascript/Application.js` | change page metadata, renderer setup, or boot flow |
| Asset manifest & loaders | `src/javascript/Resources.js`, `src/javascript/Utils/Loader.js` | add or replace GLB models, matcaps, or textures |
| Physics & vehicle handling | `src/javascript/World/Physics.js`, `src/javascript/World/Car.js`, `src/javascript/World/Controls.js` | tune car speed, suspension, steering, or controls |
| Interactive zones & props | `src/javascript/World/Sections/`, `src/javascript/World/Objects.js`, `src/javascript/World/Areas.js` | edit playground zones, ramps, bricks, or showcase boards |
| Lighting, shadows & shaders | `src/javascript/World/Materials.js`, `src/javascript/World/Shadows.js`, `src/shaders/` | tweak matcaps, floor gradients, or post-processing |
| Audio | `src/javascript/World/Sounds.js`, `static/sounds/` | swap engine, horn, or impact sound effects |
| Static assets | `static/models/`, `static/draco/`, `static/sounds/` | replace 3D models, Draco decoder, or audio clips |

## Rules

- Keep `base: './'` in `vite.config.js` and load all static assets via relative
  paths (`./models/...`, `./sounds/...`, `draco/`) so builds work from any
  sub-path.
- Record every third-party asset or code port in `CREDITS.md` with its source
  and license.
