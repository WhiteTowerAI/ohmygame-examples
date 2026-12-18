/**
 * NIGHT RUN (霓虹夜驰): an arcade drift truck race on a rain-soaked night circuit for up to four racers,
 * featuring a 14×9 custom track forge, CMA-ES AI racing-line solver, and @ohmygame/game-sdk cloud saves & leaderboards.
 */

import type { Scene3DSource } from '@pixi/3d';
import { View3D } from '@pixi/3d';
import type { Texture } from 'pixi.js';
import { Application, Assets, UPDATE_PRIORITY } from 'pixi.js';

import { GameAudio } from './Audio';
import { bootDone, bootFail, canRun } from './boot';
import { CameraRig } from './CameraRig';
import { DriftMarks } from './DriftMarks';
import { Flow } from './Flow';
import { Game } from './Game';
import { getLang } from './i18n';
import { LensFx } from './look/LensFx';
import { NightLook } from './look/NightLook';
import { HORIZON } from './look/NightSky';
import { Pyro } from './look/Pyro';
import { TruckLights } from './look/TruckLights';
import { Weather } from './look/Weather';
import { installNetHooks } from './net/hooks';
import { Occluders } from './Occluders';
import { CarEffects } from './Particles';
import { PhysicsWorld } from './Physics';
import { Race } from './Race';
import { Course } from './race/course';
import { installLineHooks } from './race/line/hooks';
import { LineService } from './race/line/LineService';
import { baseLine } from './race/line/RacingLine';
import { BASE_ROUTE } from './race/route';
import { MAX_RACERS, TRUCK_COLORS } from './race/truck';
import { ResolutionGovernor } from './ResolutionGovernor';
import type { RenderScale } from './testHooks';
import { installTestHooks } from './testHooks';
import type { TrackDef } from './track/code';
import { BASE_TRACK, decodeTrack, isTrackError } from './track/code';
import { installTrackHooks } from './track/hooks';
import type { CarColor } from './ui/contract';
import { createGameUI } from './ui/GameUI';
import { Venue } from './Venue';

const MAX_RESOLUTION = 1.5;
const MIN_RESOLUTION = 0.75;
const HITCH_MS = 100;

const ASSET_KEYS = [
  ...TRUCK_COLORS.map((color) => color.asset),
  'track-straight',
  'track-corner',
  'track-bump',
  'track-finish',
  'decoration-empty',
  'decoration-forest',
  'decoration-tents',
];

async function start(params: URLSearchParams, webgpu: boolean): Promise<void> {
  const isCover = params.has('cover');
  const app = new Application();
  const pinned = params.has('resolution');
  const pin = Number(params.get('resolution'));
  const resolution =
    pin > 0
      ? Math.min(MAX_RESOLUTION, Math.max(MIN_RESOLUTION, pin))
      : isCover
        ? MAX_RESOLUTION
        : Math.min(window.devicePixelRatio || 1, MAX_RESOLUTION);

  await app.init({
    resizeTo: window,
    preference: webgpu ? 'webgpu' : 'webgl',
    backgroundColor: HORIZON,
    resolution,
    autoDensity: true,
  });

  document.body.appendChild(app.canvas);

  await Assets.init({ basePath: import.meta.env.BASE_URL });

  const [smokeTexture, ...sourceList] = await Promise.all([
    Assets.load<Texture>('racing/sprites/smoke.png'),
    ...ASSET_KEYS.map((key) => Assets.load<Scene3DSource>(`racing/${key}.glb`)),
  ]);

  const sources: Record<string, Scene3DSource> = Object.create(null);

  ASSET_KEYS.forEach((key, i) => {
    sources[key] = sourceList[i];
  });

  const look = new NightLook();
  const fx = new LensFx();
  const view3d = new View3D({ autoResize: true, ...look.viewOptions, passes: look.passes });

  app.stage.addChild(view3d);

  const course = new Course(BASE_TRACK, BASE_ROUTE, baseLine());
  const occluders = new Occluders(course);

  occluders.timing = params.has('debug');
  const rig = new CameraRig(view3d, occluders, course);

  look.attach(view3d, rig.klipp, fx);

  const physics = new PhysicsWorld();
  const venue = new Venue({ view: view3d, sources, physics, occluders, fx, course });

  const effects = new CarEffects(view3d.root, smokeTexture);
  const marks = new DriftMarks(view3d.root, MAX_RACERS * 2);
  const lights = new TruckLights(view3d.root, fx);
  const race = new Race({ parent: view3d.root, sources, physics, effects, marks, lights, course });
  const weather = new Weather(view3d.root, view3d.camera, smokeTexture, fx);
  const pyro = new Pyro(view3d.root, fx);
  const audio = new GameAudio();
  const lines = new LineService(localStore(), params);

  if (!isCover) void audio.load();

  const game = new Game({
    app,
    resolution,
    view: view3d,
    race,
    rig,
    look,
    venue,
    set: venue.set,
    weather,
    pyro,
    lights,
    effects,
    marks,
    audio,
    lines,
  });
  const treeSeed = Number.parseInt(params.get('treeSeed') ?? '', 10);

  if (Number.isInteger(treeSeed)) game.treeSeed = treeSeed;

  const flow = new Flow({ app, resolution, view: view3d, game, audio, params, createUI: createGameUI });

  game.setTrack(initialTrack(params));

  await flow.ui.ready;
  flow.open();
  bootDone();

  if (params.has('podium')) {
    const order = race.racers.map((racer) => racer.id).sort(() => Math.random() - 0.5);
    const names = ['Viper', 'Nova', 'Blaze', 'Rook'];

    game.showResults(order);
    flow.ui.show({
      id: 'results',
      role: 'solo',
      rows: order.map((id, i) => ({
        id,
        place: i + 1,
        name: names[i],
        car: (race.getRacer(id)?.color ?? 0) as CarColor,
        isBot: true,
        isYou: false,
        time: 61_400 + i * 840,
        gap: i * 840,
        bestLap: 29_120 + i * 310,
      })),
    });
  }

  const scale = governResolution(app, resolution, !pinned && !isCover);
  const onTrackBuilt = game.onTrackBuilt;

  game.onTrackBuilt = (def) => {
    onTrackBuilt?.(def);
    scale.restart();
  };

  installTestHooks({ app, view: view3d, race, rig, game, flow, scale });
  installTrackHooks({ app, view: view3d, game, venue });
  installNetHooks(flow);
  installLineHooks(lines, race);

  Object.assign(window, {
    __OHMYGAME_PLAYTEST__: {
      getState: () => ({
        screen: flow.screen,
        phase: game.phase,
        lang: getLang(),
        racers: race.racers.length,
        track: game.course.def.name || 'Night Run',
      }),
      quickRace: () => flow.quickRace(),
      openTracks: () => flow.openTracks('library'),
      openLeaderboard: () => flow.openLeaderboard(),
    },
  });

  if (isCover) {
    audio.setSound(false);
    flow.ui.container.visible = false;

    const boot = document.getElementById('boot');
    if (boot) boot.style.display = 'none';

    const hero = document.createElement('div');
    hero.className = 'nr-cover-hero';
    hero.innerHTML = `
      <div class="nr-cover-kicker">3D SYNTHWAVE ARCADE · TRACK FORGE</div>
      <h1 class="nr-cover-title">NIGHT RUN</h1>
      <div class="nr-cover-sub">霓虹夜驰 · 雨夜漂移竞速与 14×9 赛道工坊</div>
    `;
    document.body.appendChild(hero);

    // Stage 4 colorful trucks battling closely ahead of the attract chase camera under floodlights
    game.showAttract(4);
    const route = game.course.route;
    const baseS = (venue.plan?.attractStart ?? 0) + 1.5;
    const offsets: readonly [number, number][] = [
      [0, 0.9],
      [4.2, -1.05],
      [8.4, 0.95],
      [12.8, -0.85],
    ];
    const spot = { x: 0, y: 0, z: 0 };
    race.racers.forEach((racer, idx) => {
      const [ds, lane] = offsets[idx] ?? [idx * 4, 0];
      const s = baseS + ds;
      const yaw = route.point(s, lane, spot);
      race.resume(racer.id, spot.x, spot.y, spot.z, yaw, s, 0);
    });

    let simElapsed = 0;
    let settledFrames = 0;
    const waitCover = (): void => {
      simElapsed += Math.min(app.ticker.deltaMS / 1000, 1 / 30);
      if (simElapsed >= 0.72) {
        game.setPaused(true);
        settledFrames++;
        if (settledFrames >= 4) {
          app.ticker.remove(waitCover);
          document.documentElement.dataset.coverReady = 'true';
        }
      }
    };
    app.ticker.add(waitCover);
  }
}

function initialTrack(params: URLSearchParams): TrackDef {
  const code = params.get('track') ?? '';
  const def = decodeTrack(code, params.get('tn') ?? undefined);

  if (!isTrackError(def)) return def;

  console.warn(`[night-run] ?track=${code} isn't a track (${def}); racing Night Run`);

  return BASE_TRACK;
}

function localStore(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function governResolution(app: Application, display: number, governed: boolean): RenderScale & { restart(): void } {
  const apply = (scale: number): void => app.renderer.resize(window.innerWidth, window.innerHeight, scale);
  let governor = new ResolutionGovernor(MIN_RESOLUTION, display, display, apply);
  const restart = (scale: number): void => {
    governor = new ResolutionGovernor(MIN_RESOLUTION, display, scale, apply);
  };

  if (governed) {
    document.addEventListener('visibilitychange', () => restart(governor.scale));
    app.ticker.add(
      () => {
        const ms = app.ticker.elapsedMS;

        if (ms <= HITCH_MS) governor.frame(ms / 1000);
      },
      null,
      UPDATE_PRIORITY.HIGH,
    );
  }

  return {
    get current() {
      return governor.scale;
    },
    force(scale: number) {
      restart(scale);
      apply(scale);
    },
    restart() {
      restart(governor.scale);
    },
  };
}

const params = new URLSearchParams(location.search);
const webgpu = params.get('renderer') === 'webgpu';

if (canRun(webgpu)) {
  start(params, webgpu).catch((error: unknown) => {
    console.error(error);
    bootFail('error', error instanceof Error ? error.message : String(error));
  });
} else {
  bootFail('unsupported');
}
