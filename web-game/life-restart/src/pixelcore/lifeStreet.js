// @ts-check
// lifeStreet.js — "浮生百岁长街" (Life Avenue) built on pixelcore's WebGL2 deferred 2D lighting engine.
// Internal frame: 480 × 270 (16:9), integer-scaled by present.js; world width: 1920 × 270 (4 screens wide).
// Six architectural eras along X (0 → 100+ years):
//   1. x 60..350   垂髫院落 (0-11岁): Whitewashed Jiangnan courtyard, wooden gate, weeping willow, warm doorway lamp
//   2. x 360..670  少年书院 (12-21岁): Two-story academy hall, bell gable, lit mullioned classroom panes
//   3. x 680..1040 青年夜市 (22-35岁): Bustling timber shops, striped cloth awnings, swinging lantern spans
//   4. x 1050..1380 不惑水岸 (36-59岁): Timber bridge deck, waterside teahouse pavilion, plum blossom tree
//   5. x 1390..1660 花甲松庭 (60-89岁): Gentle stone steps, gnarled mountain pines, tea kiosk & stone lanterns
//   6. x 1670..1890 期颐星坛 (90-100+岁): High bluestone star terrace, carved pillars & celestial brazier

import {
  createApp, STEP, setFrame, bakeScene, blockoutScene, planGrid, Z, FACE_MIN_H, OCC_CAST,
  rampFrom, buildPalette, registerPalette, hexToLinear, keyLight, blendEnv, areasFromEmitters,
  shapeMask, shapeFn, shapePoly, shapeRect, formRelief, formPlane, patternOf, paintSurface,
  buildWall, wallOpenings, buildRoof, buildDeck, buildTruss, buildCanvas,
  treeTrunk, crownMass, bakeRim, bakeOcclusion,
  createTilemap, createMoverWorld, createPlatformer, createVirtualInput, createCamera, createHero,
  createWind, createLife, createLamp, createCollider,
  createBlades, createStrands, createSpan, createHanger,
  createParticles, defineEmitters, createWeather, createPuffs,
} from './engine/pixelcore.js';

export const VIEW_W = 544;
export const VIEW_H = 240;
export const WORLD_W = 1920;
export const WORLD_H = 270;

const S = setFrame(VIEW_W, VIEW_H);
const px = S.px;

// ---- Palette Ramps (dark → light, carefully budgeted under 256 total lit entries) ----------------
const R_SKY = [0x121324, 0x1d213b, 0x2f3559, 0x4f4a70, 0x826578, 0xb88672];
const R_MTN = [0x181c30, 0x262d47, 0x394363, 0x556284];
const R_SLATE = [0x161a26, 0x252c3d, 0x38435c, 0x50607d, 0x6f82a3];
const R_STONE = [0x1c1b24, 0x2f2e3b, 0x474657, 0x646378, 0x87869c];
const R_TIMBER = [0x221411, 0x3d231c, 0x5c362a, 0x804e3c, 0xa66a52];
const R_PLASTER = [0x47414a, 0x6b646e, 0x948c92, 0xc0b7b6, 0xe6ded6];
const R_FOLIAGE = [0x122320, 0x1e3b32, 0x2f5947, 0x487a5d, 0x6aa077];
const R_BLOSSOM = [0x471620, 0x7a2531, 0xb53c42, 0xe06a58, 0xf7a37e];
const R_AMBER = [0x572f13, 0x8c501c, 0xc7792b, 0xf0ad45, 0xffdf85];

/** @type {any} */
export const LIFE_PLAN = {
  version: 1,
  size: [VIEW_W, VIEW_H],
  scene: [WORLD_W, WORLD_H],
  start: [0.06, 0.80],
  palette: {
    colors: [0x0a0c12, 0xfff3c4],
    ramps: {
      sky: R_SKY,
      mtn: R_MTN,
      slate: R_SLATE,
      stone: R_STONE,
      timber: R_TIMBER,
      plaster: R_PLASTER,
      foliage: R_FOLIAGE,
      blossom: R_BLOSSOM,
      amber: R_AMBER,
    },
  },
  planes: [
    { name: 'sky', depth: 1, value: [18, 62] },
    { name: 'bg3', depth: 0.82, parallax: 0.16, value: [18, 46] },
    { name: 'bg2', depth: 0.52, parallax: 0.36, value: [16, 54] },
    { name: 'bg1', depth: 0.24, parallax: 0.64, value: [14, 64] },
    { name: 'play', depth: 0, value: [10, 86] },
  ],
  shapes: [
    // Open sky backdrop
    { id: 'sky_box', plane: 'sky', shape: { box: [0, 0, 1, 1] }, form: { kind: 'flat' }, material: { ramp: 'sky', body: 2 } },

    // Far mountain range silhouettes (bg3)
    { id: 'mtn_west', plane: 'bg3', shape: { outline: [[0, 0.88], [0.08, 0.48], [0.21, 0.60], [0.34, 0.39], [0.49, 0.62], [0.55, 0.88]] }, form: { kind: 'plane', pitch: 24, yaw: 20 }, material: { ramp: 'mtn', body: 1 } },
    { id: 'mtn_east', plane: 'bg3', shape: { outline: [[0.44, 0.88], [0.58, 0.42], [0.71, 0.55], [0.85, 0.33], [0.96, 0.50], [1, 0.44], [1, 0.88]] }, form: { kind: 'plane', pitch: 26, yaw: -18 }, material: { ramp: 'mtn', body: 2 } },

    // Mid-far town horizon blockout (bg2)
    { id: 'town_ridge', plane: 'bg2', shape: { box: [0.02, 0.56, 0.96, 0.34] }, form: { kind: 'flat' }, material: { ramp: 'slate', body: 1 } },

    // Mid-near garden wall band (bg1)
    { id: 'garden_band', plane: 'bg1', shape: { box: [0.01, 0.66, 0.98, 0.24] }, form: { kind: 'flat' }, material: { ramp: 'stone', body: 1 } },

    // Play plane ground slabs (planGrid turns cast: 'slab' into walkable 8px tiles with automatic 1-tile slopes!)
    // Main cobblestone avenue: y = 232..270 (rows 29..33 -> top at y = 232)
    { id: 'street_main', plane: 'play', shape: { box: [0, 0.86, 0.73, 0.14] }, form: { kind: 'flat' }, material: { ramp: 'stone', body: 2, cast: 'slab' } },
    // Pine terrace step 1 (1 tile higher: y = 224..270)
    { id: 'street_pine', plane: 'play', shape: { box: [0.725, 0.83, 0.145, 0.17] }, form: { kind: 'flat' }, material: { ramp: 'stone', body: 2, cast: 'slab' } },
    // Star terrace step 2 (1 tile higher again: y = 216..270)
    { id: 'street_star', plane: 'play', shape: { box: [0.865, 0.80, 0.135, 0.20] }, form: { kind: 'flat' }, material: { ramp: 'stone', body: 3, cast: 'slab' } },

    // Glowing lamp & window proxies in plan so blockoutScene pre-populates Oklab lit tones in B.colors
    { id: 'lamp_proxy_amber', plane: 'play', role: 'light', shape: { box: [0.10, 0.68, 0.006, 0.025] }, material: { ramp: 'amber', body: 4, emis: 115 } },
    { id: 'lamp_proxy_blossom', plane: 'play', role: 'light', shape: { box: [0.42, 0.65, 0.006, 0.025] }, material: { ramp: 'blossom', body: 4, emis: 115 } },
    { id: 'facade_sample_plaster', plane: 'play', shape: { box: [0.06, 0.56, 0.08, 0.30] }, form: { kind: 'flat' }, material: { ramp: 'plaster', body: 3 } },
    { id: 'facade_sample_timber', plane: 'play', shape: { box: [0.38, 0.50, 0.10, 0.36] }, form: { kind: 'flat' }, material: { ramp: 'timber', body: 2 } },
    { id: 'facade_sample_foliage', plane: 'play', shape: { box: [0.16, 0.52, 0.05, 0.32] }, form: { kind: 'round' }, material: { ramp: 'foliage', body: 2 } },
  ],
  light: {
    key: { azimuth: 128, elevation: 34, color: 0xffd2a6, intensity: 0.92 },
    fill: { near: 0.42, far: 0.38 },
    haze: { color: 0x3b3554, from: 0.08, to: 0.62 },
    lamps: [
      { x: 0.085, y: 0.72, plane: 'play', color: 0xffb85c, radius: 0.34 },
      { x: 0.165, y: 0.73, plane: 'play', color: 0xffb85c, radius: 0.30 },
      { x: 0.255, y: 0.69, plane: 'play', color: 0xffcf78, radius: 0.36 },
      { x: 0.335, y: 0.72, plane: 'play', color: 0xffb85c, radius: 0.30 },
      { x: 0.415, y: 0.68, plane: 'play', color: 0xff7a66, radius: 0.38 },
      { x: 0.485, y: 0.70, plane: 'play', color: 0xffb85c, radius: 0.38 },
      { x: 0.535, y: 0.72, plane: 'play', color: 0xff9e5e, radius: 0.32 },
      { x: 0.615, y: 0.68, plane: 'play', color: 0xffcf78, radius: 0.36 },
      { x: 0.695, y: 0.72, plane: 'play', color: 0xffb85c, radius: 0.30 },
      { x: 0.785, y: 0.68, plane: 'play', color: 0xffc978, radius: 0.34 },
      { x: 0.855, y: 0.69, plane: 'play', color: 0xffb85c, radius: 0.30 },
      { x: 0.935, y: 0.64, plane: 'play', color: 0xffe08c, radius: 0.42 },
    ],
  },
  regions: [
    { name: 'courtyard', box: [0.04, 0.46, 0.15, 0.40] },
    { name: 'academy', box: [0.20, 0.40, 0.15, 0.46] },
    { name: 'market', box: [0.37, 0.38, 0.18, 0.48] },
    { name: 'pavilion', box: [0.56, 0.44, 0.16, 0.42] },
    { name: 'pines', box: [0.73, 0.36, 0.13, 0.48] },
    { name: 'altar', box: [0.87, 0.38, 0.11, 0.44] },
  ],
};

// Map life age (0..105) to world X coordinate along the 1920px street
export function ageToWorldX(age) {
  const clamped = Math.max(0, Math.min(105, age));
  if (clamped <= 12) return Math.round(92 + (clamped / 12) * 240);          // 92..332  垂髫院落
  if (clamped <= 22) return Math.round(332 + ((clamped - 12) / 10) * 320);  // 332..652 少年书院
  if (clamped <= 36) return Math.round(652 + ((clamped - 22) / 14) * 375);  // 652..1027 青年夜市
  if (clamped <= 60) return Math.round(1027 + ((clamped - 36) / 24) * 340); // 1027..1367 不惑水岸
  if (clamped <= 88) return Math.round(1367 + ((clamped - 60) / 28) * 285); // 1367..1652 花甲松庭
  return Math.round(1652 + ((clamped - 88) / 17) * 184);                    // 1652..1836 期颐星坛
}

export const ERA_ZONES = [
  { id: 'childhood', minAge: 0, maxAge: 11, x: 195, name: '童年老街' },
  { id: 'academy', minAge: 12, maxAge: 21, x: 505, name: '钟楼学园' },
  { id: 'market', minAge: 22, maxAge: 35, x: 855, name: '霓虹夜市' },
  { id: 'pavilion', minAge: 36, maxAge: 59, x: 1205, name: '临水茶街' },
  { id: 'pines', minAge: 60, maxAge: 87, x: 1515, name: '松风公园' },
  { id: 'star', minAge: 88, maxAge: 120, x: 1765, name: '观星高台' },
];

export function getEraForAge(age) {
  for (const z of ERA_ZONES) {
    if (age <= z.maxAge) return z;
  }
  return ERA_ZONES[ERA_ZONES.length - 1];
}

// ---- Hero Ramps (distinct silhouettes against background planes) -----------------------------------
const H_SKIN = rampFrom([0x361d14, 0x784634, 0xb87e5c, 0xe3b18c, 0xfbe2c8], 5);
const H_LEGS = rampFrom([0x10131c, 0x242b3b, 0x3f4a61], 4);
const H_TOP_CHILD = rampFrom([0x2d4f3e, 0x4b8063, 0x7ab58e, 0xb8e3c4], 4);
const H_TOP_YOUTH = rampFrom([0x1f3d5e, 0x386994, 0x669ec9, 0xa8d4f0], 4);
const H_TOP_PRIME = rampFrom([0x4a2028, 0x823640, 0xbd595f, 0xeb9896], 4);
const H_TOP_ELDER = rampFrom([0x3b3129, 0x665647, 0x99846e, 0xcfbd9f], 4);
const H_SCARF = rampFrom([0x5e191e, 0xa82e34, 0xe35d52, 0xffa67e], 4);
const H_HAIR_DARK = rampFrom([0x110e14, 0x29212b, 0x4a3c47], 3);
const H_HAIR_SILVER = rampFrom([0x595866, 0x9494a3, 0xd4d5e0, 0xf4f5fa], 4);

const B = blockoutScene(LIFE_PLAN, { view: [VIEW_W, VIEW_H], figures: false, spare: 52 });
const GRID = planGrid(LIFE_PLAN, [VIEW_W, VIEW_H], { slopes: true });

let paletteRegistered = false;
function ensureLifePalette() {
  if (paletteRegistered) return;
  registerPalette('life_street', buildPalette({
    colors: B.colors,
    ramps: [
      H_SKIN, H_LEGS, H_TOP_CHILD, H_TOP_YOUTH, H_TOP_PRIME, H_TOP_ELDER,
      H_SCARF, H_HAIR_DARK, H_HAIR_SILVER,
    ],
  }));
  paletteRegistered = true;
}

// ---- Custom Bake Stages: Rich Lit Pixel Architecture, Foliage & Cobblestone Street -----------------

/** Stage 1: Sky stars & distant mountain ridges (bg3) */
const stageFarMountains = {
  name: 'farMountains',
  /** @param {any} ctx */
  paint(ctx) {
    const sky = ctx.layers.sky;
    const bg3 = ctx.layers.bg3;
    const zSky = ctx.defs.sky.z;
    const z3 = ctx.defs.bg3.z;

    // Subtle 1px & 2px star clusters in upper twilight sky
    if (sky) {
      sky.brush({ z: zSky, occ: 0, emis: 80, nx: 0, ny: 0 });
      for (let i = 0; i < 46; i++) {
        const sx = ((i * 97 + 19) % (sky.w - 8)) + 4;
        const sy = ((i * 53 + 11) % Math.round(sky.h * 0.44)) + 4;
        sky.put(sx, sy, i % 5 === 0 ? 0xfff3c4 : R_SKY[4]);
        if (i % 7 === 0) sky.put(sx + 1, sy, R_SKY[5]);
      }
      sky.brush({ z: zSky, occ: 0, emis: 0, nx: 0, ny: 0 });
    }

    if (!bg3) return;
    bg3.clear();
    const w = bg3.w, h = bg3.h;
    const ridge1 = shapePoly([
      0, h, 0, h * 0.62, w * 0.11, h * 0.42, w * 0.24, h * 0.55,
      w * 0.39, h * 0.34, w * 0.53, h * 0.52, w * 0.68, h * 0.37,
      w * 0.83, h * 0.29, w * 0.94, h * 0.45, w, h * 0.40, w, h,
    ]);
    paintSurface(
      bg3,
      ridge1,
      formPlane({ pitch: 26, yaw: 18 }),
      { ramp: R_MTN, body: 1, pattern: patternOf('streaks', { cell: [px(26), px(7)], seed: 11 }), wear: 0.2, seed: 11 },
      { z: z3 }
    );
    const ridge2 = shapePoly([
      0, h, 0, h * 0.72, w * 0.16, h * 0.56, w * 0.31, h * 0.66,
      w * 0.47, h * 0.49, w * 0.63, h * 0.63, w * 0.78, h * 0.47,
      w * 0.91, h * 0.59, w, h * 0.53, w, h,
    ]);
    paintSurface(
      bg3,
      ridge2,
      formPlane({ pitch: 22, yaw: -16 }),
      { ramp: R_MTN, body: 2, pattern: patternOf('clumps', { cell: [px(18), px(10)], seed: 23 }), wear: 0.25, seed: 23 },
      { z: z3 - 1 / 255, ztest: false }
    );
    bakeRim(bg3, { dir: B.env.sun?.dir ?? [0.4, 0.85], color: 0xffcfa3, plane: true, width: 1, flank: 5, amount: 0.45 });
  },
};

/** Stage 2: Distant ancient town rooftops, pagoda towers & glowing distant panes (bg2) */
const stageTownSkyline = {
  name: 'townSkyline',
  /** @param {any} ctx */
  paint(ctx) {
    const L = ctx.layers.bg2;
    if (!L) return;
    L.clear();
    const z = ctx.defs.bg2.z;
    const baseY = 216;
    L.brush({ z, occ: 0 });

    // Continuous town foundation wall
    paintSurface(
      L,
      shapeRect(0, baseY, L.w, L.h - baseY),
      formPlane({ pitch: 10 }),
      { ramp: R_STONE, body: 1, pattern: patternOf('courses', { cell: [px(18), px(5)], seed: 31 }), seed: 31 },
      { z }
    );

    // Horizon buildings & 2 distant multi-tier pagodas
    const blocks = [
      { x: 18, w: 54, h: 42, ramp: R_PLASTER, roof: 'pitched' },
      { x: 82, w: 66, h: 52, ramp: R_TIMBER, roof: 'hip' },
      { x: 162, w: 38, h: 78, ramp: R_TIMBER, roof: 'pagoda' },
      { x: 214, w: 72, h: 48, ramp: R_PLASTER, roof: 'hip' },
      { x: 298, w: 62, h: 58, ramp: R_TIMBER, roof: 'pitched' },
      { x: 372, w: 78, h: 46, ramp: R_PLASTER, roof: 'hip' },
      { x: 464, w: 58, h: 64, ramp: R_TIMBER, roof: 'pitched' },
      { x: 536, w: 42, h: 86, ramp: R_TIMBER, roof: 'pagoda' },
      { x: 592, w: 76, h: 50, ramp: R_PLASTER, roof: 'hip' },
      { x: 682, w: 68, h: 44, ramp: R_STONE, roof: 'pitched' },
      { x: 762, w: 64, h: 56, ramp: R_TIMBER, roof: 'hip' },
      { x: 840, w: 74, h: 48, ramp: R_STONE, roof: 'hip' },
      { x: 924, w: 66, h: 54, ramp: R_PLASTER, roof: 'pitched' },
    ];

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.x >= L.w - 12) continue;
      L.brush({ z, occ: 0 });
      if (b.roof === 'pagoda') {
        // 3-tier ancient pagoda tower
        let py = baseY;
        for (let tier = 0; tier < 3; tier++) {
          const tw = b.w - tier * 8;
          const th = 22 - tier * 2;
          const tx = b.x + tier * 4;
          buildWall(L, tx, py - th, tw, th, {
            ramp: R_TIMBER, body: 1, courses: 'board', side: 5, deep: true, keyShade: 0.4,
            openings: wallOpenings(tw, th, { doors: 0, windows: 2, lit: 0.6, color: R_AMBER[4], emis: 130, seed: 90 + i * 7 + tier }),
            seed: 90 + i * 7 + tier,
          });
          buildRoof(L, {
            x: tx - 5, y: py - th - 9, w: tw + 11, h: 10,
            kind: tier === 2 ? 'pitched' : 'hip', ramp: R_SLATE, body: 2, rows: 'shingle', deep: true, keyShade: 0.4, seed: 120 + tier,
          });
          py -= th + 7;
        }
      } else {
        const ops = wallOpenings(b.w, b.h, {
          doors: 0, windows: 3, lit: 0.45, shuttered: 0.25,
          color: R_AMBER[3], emis: 120, seed: 40 + i,
        });
        buildWall(L, b.x, baseY - b.h, b.w, b.h, {
          ramp: b.ramp, body: 2, courses: b.ramp === R_TIMBER ? 'board' : 'block',
          side: 7, sideOn: 'right', eave: 2, deep: true, keyShade: 0.35, openings: ops, seed: 40 + i,
        });
        buildRoof(L, {
          x: b.x - 4, y: baseY - b.h - 13, w: b.w + 13, h: 14,
          kind: /** @type {'hip'|'pitched'} */ (b.roof), ramp: R_SLATE, body: 2, rows: 'shingle', deep: true, keyShade: 0.35, seed: 40 + i,
        });
      }
    }

    bakeRim(L, { dir: B.env.sun?.dir ?? [0.4, 0.85], color: 0xffd7a8, plane: true, width: 1, flank: 6, amount: 0.5 });
  },
};

/** Stage 3: Mid-street garden walls, secondary houses & lush trees (bg1) */
const stageMidStreet = {
  name: 'midStreet',
  /** @param {any} ctx */
  paint(ctx) {
    const L = ctx.layers.bg1;
    if (!L) return;
    L.clear();
    const z = ctx.defs.bg1.z;
    const baseY = 228;
    L.brush({ z, occ: 0 });

    // Low Jiangnan courtyard wall with slate coping running along mid-plane
    buildWall(L, 0, baseY - 24, L.w, 28, {
      ramp: R_PLASTER, body: 2, courses: 'block', pitch: 5, plinth: 5, eave: 2, deep: true, keyShade: 0.25, seed: 71,
    });
    buildRoof(L, {
      x: 0, y: baseY - 28, w: L.w, h: 5, kind: 'slope', ramp: R_SLATE, body: 2, rows: 'shingle', deep: true, seed: 72,
    });

    // Mid-plane trees & secondary pavilions peeking over the courtyard wall
    const trees = [
      { x: 95, h: 74, w: 8, rx: 28, ry: 18, ramp: R_FOLIAGE, lean: 6 },
      { x: 265, h: 82, w: 9, rx: 32, ry: 20, ramp: R_FOLIAGE, lean: -5 },
      { x: 470, h: 76, w: 8, rx: 26, ry: 17, ramp: R_BLOSSOM, lean: 7 },
      { x: 690, h: 86, w: 10, rx: 34, ry: 20, ramp: R_FOLIAGE, lean: -8 },
      { x: 910, h: 78, w: 9, rx: 30, ry: 18, ramp: R_BLOSSOM, lean: 5 },
      { x: 1110, h: 92, w: 11, rx: 36, ry: 19, ramp: R_FOLIAGE, lean: 11, flat: 0.45 },
      { x: 1265, h: 84, w: 10, rx: 32, ry: 17, ramp: R_FOLIAGE, lean: -9, flat: 0.5 },
    ];
    for (let i = 0; i < trees.length; i++) {
      const tr = trees[i];
      if (tr.x >= L.w - 20) continue;
      L.brush({ z, occ: 0 });
      const res = treeTrunk(L, {
        x: tr.x, y: baseY - 20, h: tr.h, w: tr.w, lean: tr.lean, flare: 4, limbs: 3,
        ramp: R_TIMBER, body: 2, seed: 200 + i,
      });
      crownMass(L, {
        x: res.top[0], y: res.top[1] - 4, rx: tr.rx, ry: tr.ry,
        ramp: tr.ramp, body: 3, clumps: 4, flat: tr.flat ?? 0.1, seed: 240 + i,
      });
      for (let k = 0; k < res.tips.length; k += 2) {
        crownMass(L, {
          x: res.tips[k], y: res.tips[k + 1], rx: Math.round(tr.rx * 0.62), ry: Math.round(tr.ry * 0.62),
          ramp: tr.ramp, body: 2, clumps: 3, flat: tr.flat ?? 0.1, seed: 280 + i * 5 + k,
        });
      }
    }

    // Mid-ground tea pavilions
    const mids = [
      { x: 155, w: 74, h: 52, ramp: R_TIMBER },
      { x: 350, w: 86, h: 58, ramp: R_PLASTER },
      { x: 555, w: 92, h: 62, ramp: R_TIMBER },
      { x: 775, w: 84, h: 56, ramp: R_PLASTER },
      { x: 995, w: 78, h: 54, ramp: R_TIMBER },
    ];
    for (let i = 0; i < mids.length; i++) {
      const m = mids[i];
      if (m.x >= L.w - 30) continue;
      L.brush({ z, occ: 0 });
      buildWall(L, m.x, baseY - m.h, m.w, m.h, {
        ramp: m.ramp, body: 2, courses: m.ramp === R_TIMBER ? 'plank' : 'block',
        side: 8, eave: 3, deep: true, keyShade: 0.25,
        openings: wallOpenings(m.w, m.h, { doors: 0, windows: 3, lit: 0.55, color: R_AMBER[4], emis: 145, seed: 310 + i }),
        seed: 310 + i,
      });
      buildRoof(L, {
        x: m.x - 6, y: baseY - m.h - 15, w: m.w + 18, h: 16,
        kind: 'hip', ramp: R_SLATE, body: 2, rows: 'shingle', deep: true, seed: 350 + i,
      });
    }

    bakeOcclusion(L, { reach: 3, levels: 2 });
  },
};

/** Stage 4: Play-plane cobblestone ground & cut stone strata */
const stagePlayGround = {
  name: 'playGround',
  /** @param {any} ctx */
  paint(ctx) {
    const P = ctx.layers.surface;
    const s = ctx.surface;
    const seed = ctx.seed;
    const body = shapeMask(s.solid, s.w, s.h);
    const crust = shapeFn(0, 0, s.w, s.h, (x, y) => (s.solid[y * s.w + x] && s.up[y * s.w + x] <= 3 ? 1 : 0));

    // Cut stone masonry foundation
    paintSurface(
      P,
      body,
      formRelief({ surface: s, round: px(7), bumps: [[0.025 / S.k, S.len(8)], [0.06 / S.k, S.len(4)]], seed }),
      { ramp: R_STONE, body: 2, pattern: patternOf('courses', { cell: [px(28), px(7)], seed: seed + 3 }), wear: 0.32, occ: 255, seed: seed + 3 },
      { z: Z.SURFACE }
    );
    // Lit bluestone flagstone top surface the hero walks on
    paintSurface(
      P,
      crust,
      formPlane({ pitch: 66 }),
      { ramp: R_STONE, body: 3, pattern: patternOf('tiles', { cell: [px(14), px(4)], seed: seed + 5 }), occ: 255 },
      { z: Z.SURFACE, ztest: false }
    );
  },
};

/** Stage 5: Six Life Eras of Foreground Lit Architecture, Bridges, Trees & Milestone Steles */
const stagePlayArchitecture = {
  name: 'playArchitecture',
  /** @param {any} ctx */
  paint(ctx) {
    const P = ctx.layers.surface;
    // Place architecture slightly behind the hero's walking lane (Z.HERO is 0.5; Z.SURFACE is 0.5; buildings sit at z = 0.54 so the hero walks cleanly in front!)
    const Z_BLDG = Z.HERO + 0.045;
    const Z_ROOF = Z.HERO + 0.032;
    const Z_PROP = Z.HERO + 0.022;
    const y0 = 232; // Main cobblestone top

    /** Helper: stone streetlamp post with glowing lantern housing */
    const paintLampPost = (/** @type {number} */ lx, /** @type {number} */ gy, /** @type {number} */ h, /** @type {number[]} */ glowRamp) => {
      P.brush({ z: Z_PROP, occ: 0 });
      // Stone pedestal & timber post
      buildWall(P, lx - 3, gy - 6, 6, 6, { ramp: R_STONE, body: 2, courses: 'none', surface: true });
      buildWall(P, lx - 1, gy - h, 3, h - 6, { ramp: R_TIMBER, body: 2, courses: 'board' });
      // Small pitched cap
      buildRoof(P, { x: lx - 5, y: gy - h - 6, w: 11, h: 5, kind: 'pitched', ramp: R_SLATE, body: 3, rows: 'none' });
      // Glowing lantern core (emissive 115, non-occluding so point light shines freely!)
      P.brush({ z: Z_PROP - 0.004, occ: 0, emis: 115, nx: 0, ny: -0.2 });
      P.rect(lx - 2, gy - h - 1, 5, 5, glowRamp[4]);
      P.brush({ z: Z_BLDG, occ: 0, emis: 0, nx: 0, ny: 0 });
    };

    /** Helper: engraved stone milestone stele along the avenue */
    const paintMilestoneStele = (/** @type {number} */ mx, /** @type {number} */ gy, /** @type {boolean} */ grand) => {
      const w = grand ? 12 : 9;
      const h = grand ? 22 : 16;
      P.brush({ z: Z_PROP, occ: 0 });
      buildWall(P, mx - (w >> 1) - 2, gy - 4, w + 4, 4, { ramp: R_STONE, body: 2, courses: 'none', surface: true });
      buildWall(P, mx - (w >> 1), gy - h, w, h - 4, {
        ramp: R_STONE, body: 3, courses: 'block', side: 2,
        openings: [{ x: 2, y: 3, w: w - 4, h: h - 10, kind: 'lit', ramp: R_AMBER, emis: grand ? 110 : 75 }],
      });
      buildRoof(P, { x: mx - (w >> 1) - 2, y: gy - h - 5, w: w + 5, h: 5, kind: 'pitched', ramp: R_SLATE, body: 3, rows: 'none' });
    };

    // =========================================================================
    // ERA 1 (x 55..345): 0–11岁 垂髫青瓦院落 (Jiangnan Birth Courtyard & Weeping Willow)
    // =========================================================================
    P.brush({ z: Z_BLDG, occ: 0 });
    // Main ancestral whitewashed house
    buildWall(P, 72, y0 - 68, 96, 68, {
      ramp: R_PLASTER, body: 3, courses: 'block', pitch: 6, side: 10, sideOn: 'right', plinth: 8, trim: 3, eave: 3,
      openings: [
        { x: 18, y: 28, w: 18, h: 40, kind: 'door', ramp: R_TIMBER, leaf: 0.45 },
        { x: 52, y: 22, w: 14, h: 16, kind: 'lit', color: R_AMBER[4], emis: 125 },
        { x: 72, y: 22, w: 14, h: 16, kind: 'shutter', ramp: R_TIMBER },
      ],
      seed: 101,
    });
    P.brush({ z: Z_ROOF, occ: OCC_CAST });
    buildRoof(P, { x: 64, y: y0 - 92, w: 118, h: 25, kind: 'hip', ramp: R_SLATE, body: 3, rows: 'shingle', surface: true, seed: 102 });

    // Wooden veranda deck in front of birth house
    P.brush({ z: Z_PROP, occ: 0 });
    buildDeck(P, 68, y0 - 7, 106, 7, { ramp: R_TIMBER, body: 3, top: 3, joist: 10, surface: true, seed: 103 });

    // Courtyard timber gatehouse
    P.brush({ z: Z_BLDG, occ: 0 });
    buildWall(P, 198, y0 - 48, 44, 48, {
      ramp: R_TIMBER, body: 2, courses: 'board', side: 6, plinth: 5, eave: 2,
      openings: [{ x: 12, y: 14, w: 20, h: 34, kind: 'door', ramp: R_TIMBER, leaf: 0.3 }],
      seed: 104,
    });
    P.brush({ z: Z_ROOF, occ: OCC_CAST });
    buildRoof(P, { x: 192, y: y0 - 63, w: 60, h: 16, kind: 'pitched', ramp: R_SLATE, body: 3, rows: 'shingle', surface: true, seed: 105 });

    // Courtyard weeping willow tree
    P.brush({ z: Z_BLDG, occ: 0 });
    const willow = treeTrunk(P, {
      x: 288, y: y0, h: 82, w: 11, lean: 9, bend: 5, flare: 6, knees: 2, limbs: 4,
      ramp: R_TIMBER, body: 2, surface: true, seed: 106,
    });
    crownMass(P, { x: willow.top[0], y: willow.top[1] - 4, rx: 34, ry: 20, ramp: R_FOLIAGE, body: 3, clumps: 5, droop: 0.35, seed: 107 });
    for (let k = 0; k < willow.tips.length; k += 2) {
      crownMass(P, { x: willow.tips[k], y: willow.tips[k + 1], rx: 20, ry: 13, ramp: R_FOLIAGE, body: 3, clumps: 3, droop: 0.4, seed: 108 + k });
    }

    // =========================================================================
    // ERA 2 (x 360..665): 12–21岁 钟楼白鹿书院 (Two-Story Academy & Bell Tower)
    // =========================================================================
    P.brush({ z: Z_BLDG, occ: 0 });
    // Lower academy stone-and-timber hall
    buildWall(P, 388, y0 - 62, 134, 62, {
      ramp: R_PLASTER, body: 3, courses: 'block', pitch: 6, side: 11, plinth: 9, trim: 4, eave: 3,
      openings: [
        { x: 54, y: 22, w: 24, h: 40, kind: 'door', ramp: R_TIMBER, leaf: 0.35 },
        { x: 16, y: 20, w: 14, h: 18, kind: 'lit', color: R_AMBER[4], emis: 120 },
        { x: 34, y: 20, w: 12, h: 18, kind: 'window', ramp: R_TIMBER },
        { x: 88, y: 20, w: 14, h: 18, kind: 'lit', color: R_AMBER[4], emis: 120 },
        { x: 106, y: 20, w: 14, h: 18, kind: 'lit', color: R_AMBER[3], emis: 110 },
      ],
      seed: 201,
    });
    P.brush({ z: Z_ROOF, occ: OCC_CAST });
    buildRoof(P, { x: 378, y: y0 - 78, w: 158, h: 18, kind: 'hip', ramp: R_SLATE, body: 3, rows: 'shingle', surface: true, seed: 202 });

    // Second-story scholar library & clock/bell gable
    P.brush({ z: Z_BLDG, occ: 0 });
    buildWall(P, 414, y0 - 116, 82, 40, {
      ramp: R_TIMBER, body: 2, courses: 'board', side: 8, eave: 3,
      openings: [
        { x: 14, y: 12, w: 14, h: 16, kind: 'lit', color: R_AMBER[4], emis: 125 },
        { x: 34, y: 10, w: 14, h: 18, kind: 'lit', color: R_AMBER[4], emis: 130 },
        { x: 54, y: 12, w: 14, h: 16, kind: 'window', ramp: R_TIMBER },
      ],
      seed: 203,
    });
    P.brush({ z: Z_ROOF, occ: OCC_CAST });
    buildRoof(P, { x: 404, y: y0 - 138, w: 106, h: 23, kind: 'pitched', ramp: R_SLATE, body: 3, rows: 'shingle', surface: true, seed: 204 });

    // Academy bell pavilion on right
    P.brush({ z: Z_BLDG, occ: 0 });
    buildTruss(P, 576, y0, 576, y0 - 66, 22, { ramp: R_TIMBER, body: 2, w1: 16, bay: 16, pattern: 'x', chord: 3, web: 1 });
    P.brush({ z: Z_ROOF, occ: OCC_CAST });
    buildRoof(P, { x: 556, y: y0 - 84, w: 42, h: 19, kind: 'pitched', ramp: R_SLATE, body: 3, rows: 'shingle', surface: true, seed: 205 });

    // =========================================================================
    // ERA 3 (x 680..1040): 22–35岁 灯火长乐夜市 (Bustling Night Market & Striped Awnings)
    // =========================================================================
    // Shop 1: Wine & Noodles Tavern (two-story timber with crimson-amber awning)
    P.brush({ z: Z_BLDG, occ: 0 });
    buildWall(P, 706, y0 - 82, 88, 82, {
      ramp: R_TIMBER, body: 2, courses: 'plank', side: 9, plinth: 7, trim: 3, eave: 3,
      openings: [
        { x: 14, y: 44, w: 22, h: 38, kind: 'door', ramp: R_TIMBER, leaf: 0.25 },
        { x: 46, y: 46, w: 28, h: 20, kind: 'lit', color: R_AMBER[4], emis: 135 },
        { x: 16, y: 14, w: 16, h: 16, kind: 'lit', color: R_AMBER[3], emis: 115 },
        { x: 52, y: 14, w: 18, h: 16, kind: 'lit', color: R_BLOSSOM[3], emis: 115 },
      ],
      seed: 301,
    });
    P.brush({ z: Z_ROOF, occ: OCC_CAST });
    buildRoof(P, { x: 698, y: y0 - 102, w: 108, h: 21, kind: 'hip', ramp: R_SLATE, body: 2, rows: 'shingle', surface: true, seed: 302 });
    // Striped market cloth awning
    P.brush({ z: Z_PROP, occ: 0 });
    buildCanvas(P, 702, y0 - 44, 84, 15, {
      shape: 'panel', ramp: R_BLOSSOM, ramp2: R_AMBER, body: 3, pitch: 8, slope: -0.5, scallop: 2, scallopW: 8, seed: 303,
    });

    // Shop 2: Tall Merchant Guildhouse & Lantern Archway
    P.brush({ z: Z_BLDG, occ: 0 });
    buildWall(P, 834, y0 - 98, 108, 98, {
      ramp: R_PLASTER, body: 2, courses: 'block', side: 12, plinth: 8, trim: 3, eave: 3,
      openings: [
        { x: 40, y: 56, w: 26, h: 42, kind: 'door', ramp: R_TIMBER, leaf: 0.4 },
        { x: 12, y: 58, w: 18, h: 18, kind: 'lit', color: R_AMBER[4], emis: 135 },
        { x: 76, y: 58, w: 18, h: 18, kind: 'lit', color: R_AMBER[4], emis: 135 },
        { x: 16, y: 18, w: 16, h: 18, kind: 'lit', color: R_AMBER[4], emis: 125 },
        { x: 46, y: 16, w: 18, h: 20, kind: 'lit', color: R_BLOSSOM[4], emis: 125 },
        { x: 76, y: 18, w: 16, h: 18, kind: 'shutter', ramp: R_TIMBER },
      ],
      seed: 304,
    });
    P.brush({ z: Z_ROOF, occ: OCC_CAST });
    buildRoof(P, { x: 824, y: y0 - 122, w: 132, h: 25, kind: 'hip', ramp: R_SLATE, body: 3, rows: 'shingle', surface: true, seed: 305 });
    P.brush({ z: Z_PROP, occ: 0 });
    buildCanvas(P, 832, y0 - 50, 96, 14, {
      shape: 'panel', ramp: R_AMBER, ramp2: R_TIMBER, body: 3, pitch: 9, slope: -0.45, scallop: 2, scallopW: 9, seed: 306,
    });

    // Market stall kiosk
    buildDeck(P, 976, y0 - 28, 48, 5, { ramp: R_TIMBER, body: 3, top: 2, seed: 307 });
    buildTruss(P, 982, y0, 982, y0 - 28, 4, { ramp: R_TIMBER, body: 2, pattern: 'none' });
    buildTruss(P, 1018, y0, 1018, y0 - 28, 4, { ramp: R_TIMBER, body: 2, pattern: 'none' });
    buildCanvas(P, 972, y0 - 38, 56, 12, {
      shape: 'panel', ramp: R_BLOSSOM, ramp2: R_PLASTER, body: 3, pitch: 7, slope: -0.5, scallop: 2, seed: 308,
    });

    // =========================================================================
    // ERA 4 (x 1050..1375): 36–59岁 临水听雨轩榭 (Bridge Deck, Teahouse Pavilion & Plum Tree)
    // =========================================================================
    // Timber bridge walkway & carved balustrade over canal depression
    P.brush({ z: Z_PROP, occ: 0 });
    buildDeck(P, 1058, y0 - 8, 108, 8, { ramp: R_TIMBER, body: 3, top: 3, joist: 12, surface: true, seed: 401 });
    for (let rx = 1064; rx <= 1160; rx += 16) {
      buildWall(P, rx, y0 - 18, 3, 10, { ramp: R_TIMBER, body: 3, courses: 'none' });
    }
    buildWall(P, 1062, y0 - 19, 102, 2, { ramp: R_TIMBER, body: 4, courses: 'none' });

    // Waterside Two-Story Teahouse Pavilion
    P.brush({ z: Z_BLDG, occ: 0 });
    buildWall(P, 1184, y0 - 74, 112, 74, {
      ramp: R_TIMBER, body: 3, courses: 'plank', side: 10, plinth: 8, trim: 3, eave: 3,
      openings: [
        { x: 42, y: 34, w: 24, h: 40, kind: 'door', ramp: R_TIMBER, leaf: 0.3 },
        { x: 14, y: 36, w: 18, h: 18, kind: 'lit', color: R_AMBER[4], emis: 130 },
        { x: 78, y: 36, w: 18, h: 18, kind: 'lit', color: R_AMBER[4], emis: 130 },
        { x: 22, y: 10, w: 68, h: 14, kind: 'lit', color: R_AMBER[3], emis: 115 },
      ],
      seed: 402,
    });
    P.brush({ z: Z_ROOF, occ: OCC_CAST });
    buildRoof(P, { x: 1172, y: y0 - 98, w: 138, h: 25, kind: 'hip', ramp: R_SLATE, body: 3, rows: 'shingle', surface: true, seed: 403 });

    // Blossoming crimson plum tree beside the pavilion
    P.brush({ z: Z_BLDG, occ: 0 });
    const plum = treeTrunk(P, {
      x: 1338, y: y0, h: 72, w: 10, lean: -8, bend: -4, flare: 5, limbs: 4,
      ramp: R_TIMBER, body: 2, surface: true, seed: 404,
    });
    crownMass(P, { x: plum.top[0], y: plum.top[1] - 3, rx: 28, ry: 17, ramp: R_BLOSSOM, body: 3, clumps: 4, seed: 405 });
    for (let k = 0; k < plum.tips.length; k += 2) {
      crownMass(P, { x: plum.tips[k], y: plum.tips[k + 1], rx: 16, ry: 11, ramp: R_BLOSSOM, body: 4, clumps: 3, seed: 406 + k });
    }

    // =========================================================================
    // ERA 5 (x 1390..1655, ground y1 = 224): 60–89岁 花甲苍松石阶庭 (Mountain Pines & Kiosk)
    // =========================================================================
    const y1 = 224;
    P.brush({ z: Z_BLDG, occ: 0 });
    // Gnarled ancient mountain pine 1
    const pine1 = treeTrunk(P, {
      x: 1435, y: y1, h: 96, w: 12, lean: 14, bend: 6, flare: 7, knees: 3, limbs: 4,
      ramp: R_TIMBER, body: 2, surface: true, seed: 501,
    });
    crownMass(P, { x: pine1.top[0], y: pine1.top[1] - 2, rx: 36, ry: 16, ramp: R_FOLIAGE, body: 3, clumps: 5, flat: 0.48, seed: 502 });
    for (let k = 0; k < pine1.tips.length; k += 2) {
      crownMass(P, { x: pine1.tips[k], y: pine1.tips[k + 1], rx: 22, ry: 11, ramp: R_FOLIAGE, body: 2, clumps: 3, flat: 0.5, seed: 503 + k });
    }

    // Mountain stone tea pavilion
    buildWall(P, 1506, y1 - 54, 72, 54, {
      ramp: R_STONE, body: 3, courses: 'block', side: 8, plinth: 6, eave: 3,
      openings: [
        { x: 24, y: 18, w: 22, h: 36, kind: 'door', ramp: R_TIMBER, leaf: 0.2 },
        { x: 8, y: 20, w: 10, h: 14, kind: 'lit', color: R_AMBER[4], emis: 120 },
        { x: 52, y: 20, w: 10, h: 14, kind: 'lit', color: R_AMBER[4], emis: 120 },
      ],
      seed: 508,
    });
    P.brush({ z: Z_ROOF, occ: OCC_CAST });
    buildRoof(P, { x: 1496, y: y1 - 74, w: 94, h: 21, kind: 'pitched', ramp: R_SLATE, body: 3, rows: 'shingle', surface: true, seed: 509 });

    // Pine 2 overlooking the star terrace
    P.brush({ z: Z_BLDG, occ: 0 });
    const pine2 = treeTrunk(P, {
      x: 1624, y: y1, h: 88, w: 11, lean: -11, bend: -5, flare: 6, knees: 2, limbs: 3,
      ramp: R_TIMBER, body: 2, surface: true, seed: 510,
    });
    crownMass(P, { x: pine2.top[0], y: pine2.top[1] - 2, rx: 32, ry: 15, ramp: R_FOLIAGE, body: 3, clumps: 4, flat: 0.48, seed: 511 });

    // =========================================================================
    // ERA 6 (x 1665..1885, ground y2 = 216): 90–100+岁 期颐星河仙坛 (Celestial Star Terrace)
    // =========================================================================
    const y2 = 216;
    P.brush({ z: Z_PROP, occ: 0 });
    buildDeck(P, 1682, y2 - 6, 176, 6, { ramp: R_STONE, body: 3, top: 3, joist: 14, surface: true, seed: 601 });

    // Twin carved celestial observatory pillars & archway
    P.brush({ z: Z_BLDG, occ: 0 });
    buildWall(P, 1712, y2 - 74, 14, 68, { ramp: R_STONE, body: 3, courses: 'block', side: 4, plinth: 8, trim: 2, seed: 602 });
    buildWall(P, 1814, y2 - 74, 14, 68, { ramp: R_STONE, body: 3, courses: 'block', side: 4, plinth: 8, trim: 2, seed: 603 });
    // Archway lintel & celestial roof
    buildWall(P, 1706, y2 - 84, 130, 11, {
      ramp: R_TIMBER, body: 3, courses: 'plank', side: 5,
      openings: [{ x: 48, y: 2, w: 34, h: 7, kind: 'lit', color: R_AMBER[4], emis: 130 }],
      seed: 604,
    });
    P.brush({ z: Z_ROOF, occ: OCC_CAST });
    buildRoof(P, { x: 1696, y: y2 - 104, w: 152, h: 21, kind: 'hip', ramp: R_SLATE, body: 4, rows: 'shingle', surface: true, seed: 605 });

    // Central glowing celestial brazier / astrolabe altar
    P.brush({ z: Z_PROP, occ: 0 });
    buildWall(P, 1760, y2 - 24, 22, 18, {
      ramp: R_STONE, body: 3, courses: 'block', side: 4,
      openings: [{ x: 5, y: 3, w: 12, h: 8, kind: 'lit', color: R_AMBER[4], emis: 135 }],
      seed: 606,
    });

    // ---- Streetlamp posts & Life Milestone Steles along all 6 eras ----
    paintLampPost(162, y0, 40, R_AMBER);
    paintLampPost(334, y0, 42, R_AMBER);
    paintLampPost(646, y0, 42, R_AMBER);
    paintLampPost(812, y0, 44, R_BLOSSOM);
    paintLampPost(1038, y0, 42, R_AMBER);
    paintLampPost(1362, y0, 40, R_AMBER);
    paintLampPost(1648, y1, 40, R_AMBER);
    paintLampPost(1848, y2, 42, R_AMBER);

    // 8 Milestone Steles at 0, 6, 18, 30, 40, 60, 80, 100 years
    const milestones = [
      { age: 0, grand: true },
      { age: 6, grand: false },
      { age: 18, grand: true },
      { age: 30, grand: true },
      { age: 40, grand: false },
      { age: 60, grand: true },
      { age: 80, grand: false },
      { age: 100, grand: true },
    ];
    for (const m of milestones) {
      const mx = ageToWorldX(m.age);
      const gy = mx >= 1662 ? y2 : mx >= 1392 ? y1 : y0;
      paintMilestoneStele(mx, gy, m.grand);
    }

    // Contact & crevice ambient occlusion across the entire play plane!
    bakeOcclusion(P, { reach: 4, levels: 2 });
  },
};

// ---- Build & Run the Persistent Pixelcore Instance ------------------------------------------------

/**
 * Mounts the live pixelcore WebGL2 "浮生百岁长街" app onto `canvas` and returns an imperative controller
 * for React screens (`Home`, `Mode`, `Pick`, `Alloc`, `Chara`, `Play`, `Summary`, `Achv`, `Thanks`).
 * @param {HTMLCanvasElement} canvas
 */
export async function mountLifeStreetApp(canvas) {
  setFrame(VIEW_W, VIEW_H);
  ensureLifePalette();

  // Base baked environment + two time-of-day mood endpoints for smooth blendEnv()
  const baseAreas = [];
  const ENV_DAY = B.stack.apply({
    ...B.env,
    palette: 'life_street',
    areas: baseAreas,
    bloom: { halo: 0, threshold: 0.62, strength: 0.28 },
    lights: { dither: 0.02, budget: 12 },
    ...keyLight({ azimuth: 124, elevation: 42, color: hexToLinear(0xffe1b8), intensity: 1.05, unit: S }),
  });

  const ENV_DUSK = B.stack.apply({
    ...B.env,
    palette: 'life_street',
    areas: baseAreas,
    bloom: { halo: 0, threshold: 0.56, strength: 0.34 },
    lights: { dither: 0.02, budget: 12 },
    ambient: { near: [0.065, 0.058, 0.095], far: [0.05, 0.048, 0.085] },
    ...keyLight({ azimuth: 142, elevation: 24, color: hexToLinear(0xd99b82), intensity: 0.52, unit: S }),
  });

  const LIVE_ENV = blendEnv({}, ENV_DAY, ENV_DUSK, 0.35);

  // 4 Age-Stage Hero Rigs sharing the platformer body!
  const rawH = px(25);
  const HERO_H = rawH >= 20 && rawH < FACE_MIN_H + 2 ? FACE_MIN_H + 2 : rawH;
  const CHILD_H = Math.max(17, Math.round(HERO_H * 0.74));
  const END = Math.ceil(HERO_H / 2) + 8;
  const MAP = createTilemap(GRID, { inset: END });
  const groundFn = (/** @type {number} */ x, /** @type {number} */ y) => MAP.groundBelow(x, y - 2, WORLD_H);

  const HEROS = {
    child: createHero({
      H: CHILD_H, skin: H_SKIN, top: H_TOP_CHILD, legs: H_LEGS, hair: H_HAIR_DARK,
      brow: H_LEGS[0], outline: 0x0a0c12, head: 0.36, z: Z.HERO, name: 'hero_child', face: true,
      ground: groundFn,
    }),
    youth: createHero({
      H: HERO_H, skin: H_SKIN, top: H_TOP_YOUTH, legs: H_LEGS, hair: H_HAIR_DARK,
      brow: H_LEGS[0], outline: 0x0a0c12, head: 0.32, z: Z.HERO, name: 'hero_youth', face: true,
      cloth: { joint: 'neck', ramp: H_SCARF, n: 6 }, ground: groundFn,
    }),
    prime: createHero({
      H: HERO_H + 1, skin: H_SKIN, top: H_TOP_PRIME, legs: H_LEGS, hair: H_HAIR_DARK,
      brow: H_LEGS[0], outline: 0x0a0c12, head: 0.31, z: Z.HERO, name: 'hero_prime', face: true,
      cloth: { joint: 'neck', ramp: R_AMBER, n: 6 }, ground: groundFn,
    }),
    elder: createHero({
      H: HERO_H - 1, skin: H_SKIN, top: H_TOP_ELDER, legs: H_LEGS, hair: H_HAIR_SILVER,
      brow: H_HAIR_SILVER[1], outline: 0x0a0c12, head: 0.33, z: Z.HERO, name: 'hero_elder', face: true,
      cloth: { joint: 'neck', ramp: H_SCARF, n: 5 }, ground: groundFn,
    }),
  };

  /** @param {number} x */
  function standAt(x) {
    const minTx = (END >> 3) + 1;
    const maxTx = GRID.w - 1 - minTx;
    for (let tx = Math.max(minTx, Math.min(maxTx, x >> 3)); tx <= maxTx; tx++) {
      for (let ty = 1; ty < GRID.h; ty++) {
        if (GRID.kinds[ty * GRID.w + tx] === 1 && GRID.kinds[(ty - 1) * GRID.w + tx] === 0) {
          return [tx * 8 + 4, ty * 8];
        }
      }
    }
    return [x, 232];
  }

  // Controller state driven reactively by React UI
  const ctrlState = {
    mode: /** @type {'tour' | 'courtyard' | 'play' | 'summit'} */ ('tour'),
    age: 18,
    targetX: ageToWorldX(18),
    manualPanX: /** @type {number | null} */ (null),
    duskTarget: 0.38,
    duskNow: 0.38,
    tourClock: 0,
    activeStage: /** @type {'child' | 'youth' | 'prime' | 'elder'} */ ('youth'),
    pendingBursts: /** @type {Array<{ kind: 'step' | 'rare' | 'legend' | 'choice', x?: number }>} */ ([]),
  };

  /** @type {any} */
  let simRef = null;

  /** @param {any} app */
  function createSim(app) {
    const seed = app.seed;
    const [sx, sy] = standAt(ageToWorldX(0));
    const cam = createCamera({ viewW: VIEW_W, viewH: VIEW_H, seed });
    const vInput = createVirtualInput(['left', 'right', 'up', 'down', 'jump']);
    const ps = createParticles({ capacity: 1024, seed });
    const EM = defineEmitters(ps, {
      stepDust: { preset: 'dust', colors: [R_STONE[4], R_STONE[3]], burst: 6 },
      goldSparks: { preset: 'sparks', colors: [0xfff3c4, R_AMBER[4], R_AMBER[3]], burst: 16 },
      crimsonSparks: { preset: 'sparks', colors: [0xfff3c4, R_BLOSSOM[4], R_BLOSSOM[3]], burst: 22 },
    });

    const camAnchor = { x: sx, y: sy - 20, w: 8, h: 16, onGround: true, camAnchored: true };

    const sim = {
      cam, ps, EM, vInput, camAnchor,
      world: /** @type {any} */ (null),
      ctl: /** @type {any} */ (null),
      life: /** @type {any} */ (null),
      wind: /** @type {any} */ (null),
      petalsWeather: /** @type {any} */ (null),
      snowWeather: /** @type {any} */ (null),
      bakedSpills: /** @type {any[]} */ ([]),

      reset() {
        sim.world = createMoverWorld(MAP);
        sim.ctl = createPlatformer(sim.world, sx - 4, sy - 16, {
          onEvent: (/** @type {string} */ type, /** @type {any} */ e) => app.events.emit(type, e),
        });
        for (const h of Object.values(HEROS)) {
          h.reset(sim.ctl.anim.x, sim.ctl.anim.y, 1);
        }

        sim.wind = createWind({ x: S.len(9), gust: S.len(14), seed });
        const collider = createCollider({ tilemap: MAP });
        sim.life = createLife({
          wind: sim.wind,
          events: app.events,
          collider,
          particles: ps,
          view: [VIEW_W, VIEW_H],
          seed,
          layers: B.stack,
        });

        // 1. Plan point lamps + soft window lights
        const lampPositions = [
          { x: 128, y: 196, color: 0xffba66, radius: 84, soft: true, intensity: 0.42 },
          { x: 162, y: 191, color: 0xffc470, radius: 96, soft: false, intensity: 0.95 },
          { x: 334, y: 189, color: 0xffc470, radius: 92, soft: false, intensity: 0.9 },
          { x: 454, y: 176, color: 0xffd184, radius: 96, soft: true, intensity: 0.45 },
          { x: 646, y: 189, color: 0xffc470, radius: 92, soft: false, intensity: 0.9 },
          { x: 752, y: 182, color: 0xff9e68, radius: 102, soft: true, intensity: 0.48 },
          { x: 812, y: 187, color: 0xff7e66, radius: 98, soft: false, intensity: 1.0 },
          { x: 888, y: 176, color: 0xffca75, radius: 105, soft: true, intensity: 0.48 },
          { x: 1038, y: 189, color: 0xffc470, radius: 92, soft: false, intensity: 0.9 },
          { x: 1240, y: 182, color: 0xffcf7d, radius: 104, soft: true, intensity: 0.46 },
          { x: 1362, y: 191, color: 0xffc470, radius: 92, soft: false, intensity: 0.9 },
          { x: 1542, y: 186, color: 0xffc875, radius: 88, soft: true, intensity: 0.44 },
          { x: 1648, y: 183, color: 0xffc470, radius: 92, soft: false, intensity: 0.92 },
          { x: 1771, y: 190, color: 0xffe08c, radius: 112, soft: false, intensity: 1.05 },
          { x: 1848, y: 173, color: 0xffd480, radius: 94, soft: false, intensity: 0.9 },
        ];
        for (let i = 0; i < lampPositions.length; i++) {
          const lp = lampPositions[i];
          sim.life.add(createLamp({
            x: lp.x, y: lp.y,
            color: hexToLinear(lp.color),
            intensity: lp.intensity,
            soft: lp.soft,
            radius: lp.radius,
            model: lp.soft ? 'steady' : 'flame',
            important: i === 1 || i === 6 || i === 13,
            name: `street_lamp_${i}`,
          }));
        }

        // 2. Swinging red-gold hanging lanterns (reactive pendulums with real lights!)
        const hangers = [
          { x: 204, y: 184, len: 12, color: 0xffa858 },
          { x: 530, y: 172, len: 14, color: 0xffbe6b },
          { x: 704, y: 154, len: 15, color: 0xff7b63 },
          { x: 944, y: 150, len: 15, color: 0xffae5c },
          { x: 1180, y: 156, len: 14, color: 0xffc773 },
          { x: 1708, y: 142, len: 14, color: 0xffe08c },
          { x: 1828, y: 142, len: 14, color: 0xffe08c },
        ];
        for (let i = 0; i < hangers.length; i++) {
          const hg = hangers[i];
          sim.life.add(createHanger({
            preset: 'lantern',
            x: hg.x, y: hg.y, len: hg.len,
            colors: R_BLOSSOM,
            emissive: 112,
            light: { color: hexToLinear(hg.color), radius: 74, intensity: 0.75, model: 'flame' },
            seed: 700 + i,
          }));
        }

        // 3. Overhead festive bulb & flag spans across the courtyard, night market & bridge
        sim.life.add(createSpan({
          preset: 'bulbs', x0: 168, y0: 168, x1: 282, y1: 164, sag: 11,
          colors: R_AMBER, emissive: 115, every: 18, seed: 801,
        }));
        sim.life.add(createSpan({
          preset: 'bulbs', x0: 704, y0: 138, x1: 836, y1: 134, sag: 14,
          colors: R_BLOSSOM, emissive: 120, every: 15, seed: 802,
        }));
        sim.life.add(createSpan({
          preset: 'garland', x0: 836, y0: 144, x1: 978, y1: 152, sag: 13,
          colors: R_AMBER, every: 12, seed: 803,
        }));
        sim.life.add(createSpan({
          preset: 'bulbs', x0: 1060, y0: 172, x1: 1182, y1: 158, sag: 12,
          colors: R_AMBER, emissive: 115, every: 18, seed: 804,
        }));

        // 4. Reactive swaying grass patches & weeping willow / blossom curtains
        const grassPatches = [
          { x: 46, y: 232, w: 32 },
          { x: 248, y: 232, w: 68 },
          { x: 344, y: 232, w: 42 },
          { x: 534, y: 232, w: 46 },
          { x: 656, y: 232, w: 42 },
          { x: 1026, y: 232, w: 34 },
          { x: 1314, y: 232, w: 54 },
          { x: 1412, y: 224, w: 78 },
          { x: 1588, y: 224, w: 62 },
        ];
        for (let i = 0; i < grassPatches.length; i++) {
          const gp = grassPatches[i];
          sim.life.add(createBlades({
            preset: i % 3 === 1 ? 'reeds' : 'grass',
            x: gp.x, y: gp.y, w: gp.w,
            colors: R_FOLIAGE, front: 0.35, seed: 900 + i,
          }));
        }

        // Weeping willow strands (Era 1) & plum blossom strands (Era 4)
        sim.life.add(createStrands({
          preset: 'vine', x: 266, y: 162, w: 48, len: 38, leaves: 0.65,
          colors: R_FOLIAGE, front: 0.3, seed: 950,
        }));
        sim.life.add(createStrands({
          preset: 'vine', x: 1318, y: 168, w: 40, len: 30, leaves: 0.6,
          colors: R_BLOSSOM, front: 0.25, seed: 951,
        }));

        // 5. Stepped pixel chimney & teahouse smoke puffs (lit in G-buffer!)
        sim.life.add(createPuffs({
          preset: 'smoke', x: 138, y: 138, len: 36,
          colors: [R_PLASTER[4], R_PLASTER[3], R_PLASTER[1]], seed: 960,
        }));
        sim.life.add(createPuffs({
          preset: 'steam', x: 764, y: 128, len: 28,
          colors: [R_PLASTER[4], R_PLASTER[2], R_PLASTER[1]], seed: 961,
        }));
        sim.life.add(createPuffs({
          preset: 'steam', x: 1771, y: 190, len: 24,
          colors: [R_AMBER[4], R_AMBER[3], R_PLASTER[2]], emis: 50, seed: 962,
        }));

        // 6. Seasonal drifting blossom petals & elder snow sheets
        sim.petalsWeather = sim.life.add(createWeather(ps, {
          kind: 'petals', density: 0.65, collider,
          colors: [R_BLOSSOM[4], R_BLOSSOM[3], R_PLASTER[4]],
          view: [VIEW_W, VIEW_H], seed: 980,
        }));
        sim.snowWeather = sim.life.add(createWeather(ps, {
          kind: 'snow', density: 0.55, collider,
          colors: [0xf4f5fa, R_PLASTER[4]],
          view: [VIEW_W, VIEW_H], seed: 981,
        }));
        sim.snowWeather.setLevel(0);

        cam.setScene({ pxW: GRID.pxW, pxH: GRID.pxH });
        camAnchor.x = sim.ctl.body.x;
        camAnchor.y = sim.ctl.body.y - 24;
        cam.snap(camAnchor);
      },

      /** @param {number} dt */
      step(dt) {
        const { world, ctl, life, wind, ps } = sim;

        // Pick hero rig by age
        const age = ctrlState.age;
        ctrlState.activeStage =
          age <= 11 ? 'child' : age <= 24 ? 'youth' : age <= 59 ? 'prime' : 'elder';

        // Determine target X & dusk factor by mode
        if (ctrlState.mode === 'tour') {
          ctrlState.tourClock += dt;
          // Scenic ping-pong stroll across the lit avenue on Home screen
          const wave = 0.5 - 0.5 * Math.cos(ctrlState.tourClock * 0.085);
          ctrlState.targetX = Math.round(150 + wave * 1560);
          ctrlState.duskTarget = 0.25 + 0.65 * wave;
          ctrlState.age = Math.round(wave * 88);
          ctrlState.activeStage =
            ctrlState.age <= 11 ? 'child' : ctrlState.age <= 24 ? 'youth' : ctrlState.age <= 59 ? 'prime' : 'elder';
        } else if (ctrlState.mode === 'courtyard') {
          ctrlState.targetX = 152;
          ctrlState.duskTarget = 0.22;
        } else if (ctrlState.mode === 'summit') {
          ctrlState.targetX = Math.max(1480, ageToWorldX(ctrlState.age));
          ctrlState.duskTarget = 0.88;
        } else {
          // 'play' mode: hero walks toward current age milestone along the street!
          ctrlState.targetX = ageToWorldX(ctrlState.age);
          ctrlState.duskTarget = Math.min(0.92, Math.max(0.08, (ctrlState.age / 95) * 0.88));
        }

        // Smoothly blend time-of-day lighting (morning gold -> dusk lanterns -> starlit night)
        ctrlState.duskNow += (ctrlState.duskTarget - ctrlState.duskNow) * Math.min(1, dt * 1.8);
        blendEnv(LIVE_ENV, ENV_DAY, ENV_DUSK, ctrlState.duskNow);

        // Seasonal weather crossfade (spring/youth petals -> calm prime -> peaceful elder snow)
        if (sim.petalsWeather && sim.snowWeather) {
          const petalLvl = ctrlState.age <= 38 ? 0.72 : ctrlState.age <= 52 ? 0.35 : 0.12;
          const snowLvl = ctrlState.age >= 68 ? Math.min(0.75, (ctrlState.age - 65) / 30) : 0;
          sim.petalsWeather.setLevel(petalLvl);
          sim.snowWeather.setLevel(snowLvl);
        }

        // Drive platformer walker smoothly toward ctrlState.targetX
        const hx = ctl.anim.x;
        const dx = ctrlState.targetX - hx;
        // If target jumped very far (> 520px, e.g. restarting life at age 0), teleport cleanly with burst
        if (Math.abs(dx) > 540) {
          const [nx, ny] = standAt(ctrlState.targetX);
          ctl.body.x = nx - 4;
          ctl.body.y = ny - 16;
          ctl.body.vx = 0;
          ctl.body.vy = 0;
          for (const h of Object.values(HEROS)) h.reset(nx, ny, 1);
          ps.burst(EM.goldSparks, nx, ny - 14, 14);
        }

        vInput.releaseAll();
        if (dx > 5) vInput.hold('right');
        else if (dx < -5) vInput.hold('left');
        vInput.update();

        world.update(dt);
        ctl.update(dt, vInput);
        if (ctl.body.y > GRID.pxH + px(36)) {
          const [rx, ry] = standAt(ctrlState.targetX);
          ctl.body.x = rx - 4;
          ctl.body.y = ry - 16;
        }

        // Fire any queued celebratory particle bursts at hero's position
        while (ctrlState.pendingBursts.length > 0) {
          const b = /** @type {any} */ (ctrlState.pendingBursts.shift());
          const bx = b.x ?? ctl.anim.x;
          const by = ctl.anim.y - 14;
          if (b.kind === 'legend' || b.kind === 'choice') {
            ps.burst(EM.crimsonSparks, bx, by, 24);
            ps.burst(EM.goldSparks, bx, by - 6, 16);
          } else if (b.kind === 'rare') {
            ps.burst(EM.goldSparks, bx, by, 18);
          } else {
            ps.burst(EM.stepDust, bx, ctl.anim.y - 2, 7);
          }
        }

        // Update active hero rig + particles + living world kits
        const activeHero = HEROS[ctrlState.activeStage];
        activeHero.update(dt, ctl.anim, wind.sample);
        ps.update(dt, MAP, wind.sample);
        life.actor(ctl.body, ctl.anim.vx, ctl.anim.vy);
        life.update(dt, cam);

        // Camera target: manual drag pan if active, else lead slightly ahead of the walking hero
        // Frame vertically so street sits comfortably above the bottom dialogue bar
        const desiredX = ctrlState.manualPanX !== null
          ? ctrlState.manualPanX
          : ctl.body.x + (dx > 8 ? 36 : dx < -8 ? -24 : 18);
        camAnchor.x += (desiredX - camAnchor.x) * Math.min(1, dt * 5.5);
        camAnchor.y = ctl.body.y - 22;
        cam.update(dt, camAnchor);
      },
    };

    sim.reset();
    return sim;
  }

  /** @param {any} app */
  function lifeScene(app) {
    const baked = bakeScene({
      grid: GRID,
      layers: B.stack.layers,
      stages: [stageFarMountains, stageTownSkyline, stageMidStreet, stagePlayGround, stagePlayArchitecture],
      view: [VIEW_W, VIEW_H],
      size: B.size,
      seed: B.seed,
    });

    // Compute static background light spill from baked glowing windows
    const playBaked = baked.layers.find((/** @type {any} */ l) => l.name === 'surface');
    const bg1Baked = baked.layers.find((/** @type {any} */ l) => l.name === 'bg1');
    const staticSpills = [
      ...(playBaked ? areasFromEmitters(playBaked, { max: 6, gain: 0.75, view: [VIEW_W, VIEW_H] }) : []),
      ...(bg1Baked ? areasFromEmitters(bg1Baked, { max: 4, gain: 0.55, view: [VIEW_W, VIEW_H] }) : []),
    ];

    const sim = createSim(app);
    sim.bakedSpills = staticSpills;
    simRef = sim;

    return {
      camera: sim.cam,
      enter() {
        app.renderer.setEnvironment(LIVE_ENV);
        app.renderer.preloadPalette('life_street');
        app.setLayers(baked);
      },
      update(/** @type {number} */ dt) {
        sim.step(dt);
      },
      time(/** @type {number} */ t) {
        sim.reset();
        for (let i = 0, n = Math.round(t / STEP); i < n; i++) sim.step(STEP);
      },
      render(/** @type {any} */ r) {
        if (r.gl && typeof r.setScale === 'function') {
          const cw = r.gl.drawingBufferWidth || VIEW_W;
          const ch = r.gl.drawingBufferHeight || VIEW_H;
          const fitW = cw / VIEW_W;
          const fitH = ch / VIEW_H;
          const cover = Math.min(Math.max(fitW, fitH), (ch * 1.03) / VIEW_H);
          if (cover > 0) r.setScale(cover);
        }
        sim.life.draw(r.batch, 0, r.camera);
        HEROS[ctrlState.activeStage].draw(r);
        sim.life.draw(r.batch, 1);
        sim.ps.drawInto(r.batch, r.fx);
        sim.life.drawFx(r.fx);
        sim.life.lights(r);
        sim.life.areas(LIVE_ENV);
        for (let i = 0; i < sim.bakedSpills.length; i++) {
          LIVE_ENV.areas.push(sim.bakedSpills[i]);
        }
      },
      inspect() {
        const A = sim.ctl.anim;
        return {
          x: Math.round(A.x),
          y: Math.round(A.y),
          vx: Math.round(A.vx),
          stage: ctrlState.activeStage,
          age: ctrlState.age,
          mode: ctrlState.mode,
          camX: Math.round(sim.cam.x),
          warnings: [...B.warnings, ...sim.life.warnings],
          paletteColors: B.colors.length,
        };
      },
      boxes() {
        const A = sim.ctl.anim;
        const h = ctrlState.activeStage === 'child' ? CHILD_H : HERO_H;
        return [{
          name: 'hero',
          role: 'hero',
          state: HEROS[ctrlState.activeStage].states.state,
          x: A.x - px(8),
          y: A.y - h - 2,
          w: px(16),
          h: h + 2,
        }];
      },
    };
  }

  const app = await createApp({
    canvas,
    width: VIEW_W,
    height: VIEW_H,
    seed: 20261215,
    scenes: { lifeScene },
    initial: 'lifeScene',
    pointer: false,
    pageContract: false,
    rendererOptions: {
      depth: B.stack.depth,
      letterbox: [0.067, 0.055, 0.094, 1], // #110e18 deep pixel slate frame
    },
  });

  app.start();

  return {
    app,
    /** @param {'tour' | 'courtyard' | 'play' | 'summit'} mode */
    setMode(mode) {
      if (ctrlState.mode !== mode) {
        ctrlState.mode = mode;
        ctrlState.manualPanX = null;
      }
    },
    /** @param {number} age */
    setAge(age) {
      ctrlState.age = Math.max(0, age);
      ctrlState.manualPanX = null;
    },
    /** Pan camera manually along the 1920px street (null = follow hero again) @param {number | null} worldX */
    panTo(worldX) {
      if (worldX === null) {
        ctrlState.manualPanX = null;
      } else {
        ctrlState.manualPanX = Math.max(VIEW_W * 0.5, Math.min(WORLD_W - VIEW_W * 0.5, worldX));
      }
    },
    /** Pan by delta in screen pixels @param {number} deltaWorldPx */
    panBy(deltaWorldPx) {
      const base = ctrlState.manualPanX ?? (simRef ? simRef.camAnchor.x : ctrlState.targetX);
      ctrlState.manualPanX = Math.max(VIEW_W * 0.5, Math.min(WORLD_W - VIEW_W * 0.5, base + deltaWorldPx));
    },
    /** Trigger a pixel particle burst around the hero @param {'step' | 'rare' | 'legend' | 'choice'} kind @param {number} [ageAt] */
    burst(kind, ageAt) {
      ctrlState.pendingBursts.push({
        kind,
        x: ageAt !== undefined ? ageToWorldX(ageAt) : undefined,
      });
    },
    getState() {
      return {
        age: ctrlState.age,
        era: getEraForAge(ctrlState.age),
        heroX: simRef ? Math.round(simRef.ctl.anim.x) : ctrlState.targetX,
        camX: simRef ? Math.round(simRef.cam.x) : 0,
        isManualPan: ctrlState.manualPanX !== null,
      };
    },
    destroy() {
      app.stop();
    },
  };
}
