import type { View3D } from '@pixi/3d';
import type { Application } from 'pixi.js';
import { UPDATE_PRIORITY } from 'pixi.js';

import type { GameAudio } from './Audio';
import { PAD } from './Controls';
import type { CountdownStep, Game } from './Game';
import { HudFeed } from './HudFeed';
import { tr } from './i18n';
import { LAP_CHOICES, MAX_RACERS, minLapMs, minProgress, NAME_LENGTH } from './net/messages';
import type { Seat } from './net/schema';
import type * as NetModule from './net/session';
import type { CloseReason, PoseReport, Session } from './net/session';
import type { Race, RaceImpact } from './Race';
import type { Route } from './race/route';
import { BASE_ROUTE, CELL, Route as TrackRoute } from './race/route';
import { angleDelta } from './race/truck';
import type { Racer } from './Racer';
import { RemoteTrucks } from './RemoteTrucks';
import { ohmygameBridge } from './services/ohmygameBridge';
import type { TrackDef, TrackError } from './track/code';
import { BASE_TRACK, cleanTrackName, decodeTrack, isTrackError, roomTrackCode, UNSHOWN_CHARACTERS } from './track/code';
import type { Rot, TrackDoc } from './track/doc';
import { cellX, cellY, feel, fromTrack, placement, shuffle, template, toBoard } from './track/doc';
import type { LibraryEntry } from './track/library';
import { BASE_ID, entryDoc, entryTrack, Library, trackName } from './track/library';
import type {
  CarColor,
  CreateGameUI,
  GameUI,
  HudFrame,
  NavInput,
  NewTrack,
  ResultRow,
  Role,
  Screen,
  TrackCard,
  UiActions,
} from './ui/contract';

type Home = 'title' | 'tracks' | 'editor' | 'trackLink' | 'leaderboard';

const FULL_IMPACT = 8;
const SOLO_RESULTS_AFTER_MS = 8000;
const STALLED_POSE_MS = 1000;
const FINISH_MOMENT_MS = 2600;
const PLACE_SETTLE_MS = 500;
const TRAIL_EVERY_MS = 100;
const TRAIL_FAST = 24;
const EDITOR_PREFETCH_MS = 1500;
const SYSTEM_KEY = /^(Shift|Meta|Control|Alt|OS|CapsLock|Tab|F\d)/;
const MENU_KEYS: Readonly<Record<string, NavInput>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'confirm',
  NumpadEnter: 'confirm',
  Space: 'confirm',
  Escape: 'back',
};
const PAD_NAV: readonly (readonly [number, NavInput])[] = [
  [PAD.up, 'up'],
  [PAD.down, 'down'],
  [PAD.left, 'left'],
  [PAD.right, 'right'],
  [PAD.confirm, 'confirm'],
  [PAD.back, 'back'],
];
const STORE = { name: 'nightrun:name', car: 'nightrun:car', laps: 'nightrun:laps' } as const;

const DEFAULT_NAMES = [
  'Ember',
  'Flux',
  'Ghost',
  'Halo',
  'Juno',
  'Kite',
  'Mako',
  'Onyx',
  'Pike',
  'Rally',
  'Sable',
  'Turbo',
  'Vega',
  'Wisp',
  'Zephyr',
  'Bolt',
  'Cinder',
  'Dash',
  'Echo',
  'Fang',
  'Hex',
  'Jet',
  'Lynx',
  'Raven',
] as const;

function trackErrorCopy(err: TrackError): string {
  switch (err) {
    case 'version':
      return tr('该赛道分享码需要更新版本的 Night Run。', 'This track needs a newer Night Run.');
    case 'start':
      return tr('赛道发车区需要连续三格直道。', 'The start needs three straight pieces in a row.');
    case 'size':
      return tr('该赛道尺寸超出了工坊画布范围。', 'That track is too big for the board.');
    default:
      return tr('无效的赛道链接或分享码。', 'That track link is broken.');
  }
}

const _report: PoseReport = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  speed: 0,
  steer: 0,
  drift: 0,
  charge: 0,
  boosting: false,
  progress: 0,
};

function localStore(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore blocked storage
  }
}

const asCar = (car: number): CarColor => (car & 3) as CarColor;

export interface FlowOptions {
  app: Application;
  resolution: number;
  view: View3D;
  game: Game;
  audio: GameAudio;
  createUI: CreateGameUI;
  params: URLSearchParams;
}

export class Flow implements UiActions {
  public readonly ui: GameUI;
  public session: Session | null = null;
  public screen: Screen['id'] = 'title';

  private readonly _app: Application;
  private readonly _resolution: number;
  private readonly _game: Game;
  private readonly _race: Race;
  private readonly _audio: GameAudio;
  private readonly _params: URLSearchParams;
  private readonly _debug: boolean;
  private readonly _hud: HudFeed;
  private readonly _remote: RemoteTrucks;
  private _net: typeof NetModule | null = null;
  private _unbind: (() => void)[] = [];
  private readonly _seatUnbind = new Map<string, () => void>();
  private readonly _unsubBridge: () => void;

  // -- Tracks --
  private readonly _library: Library;
  private _transient: TrackDef | null = null;
  private _transientRot: Rot | null = null;
  private _editor: { entry: LibraryEntry; history: 'restore' | 'fresh' } | null = null;
  private _tracksFocus = '';
  private _link: { def: TrackDef; from: string; rot: Rot | null } | null = null;
  private _raceFrom: string | null = null;
  private _trail: { id: string; data: Float32Array } | null = null;
  private _trailLap: number[] = [];
  private _trailLapOf = 0;
  private _trailAt = 0;
  private _trailEvent = 0;
  private readonly _routes = new Map<string, Route>();
  private _warnedFull = false;
  private _pinned = '';
  private readonly _lapsShown = new Map<string, number>();
  private _prefetchTimer: ReturnType<typeof setTimeout> | null = null;

  // -- Settings --
  private _name: string;
  private _car: CarColor;
  private _sound: boolean;
  private _laps: number;
  private readonly _bots: number;

  // -- Screen state --
  private _home: Home = 'title';
  private _paused = false;
  private _dirty = false;
  private _raceShown = '';
  private _unguarding = false;
  private _ticket = 0;

  // -- Room state seen so far --
  private _initial = true;
  private _phaseSeen = '';
  private _raceSeen = -1;
  private _resultsSeen = 0;
  private _resultsShown = false;
  private _finishedAt = 0;
  private _resultsAt = 0;
  private _soloEndAt = 0;
  private _myBestLap = 0;
  private _placeHeld = 0;
  private _place = 0;
  private _placeSince = 0;
  private _wrongWay = false;
  private _clockSeen = false;

  // -- Every frame --
  private _impact = 0;
  private _width = 0;
  private _height = 0;

  constructor(options: FlowOptions) {
    this._app = options.app;
    this._resolution = options.resolution;
    this._game = options.game;
    this._race = options.game.race;
    this._audio = options.audio;
    this._params = options.params;

    const params = options.params;
    const laps = Number.parseInt(params.get('laps') ?? read(STORE.laps) ?? '', 10);
    const bots = Number.parseInt(params.get('bots') ?? '', 10);
    const car = Number.parseInt(params.get('car') ?? read(STORE.car) ?? '', 10);

    let name = params.get('name') ?? read(STORE.name);

    if (!name) {
      name = DEFAULT_NAMES[Math.floor(Math.random() * DEFAULT_NAMES.length)];
      write(STORE.name, name);
    }

    this._name = name.replace(UNSHOWN_CHARACTERS, '').slice(0, NAME_LENGTH) || DEFAULT_NAMES[0];
    this._car = Number.isInteger(car) ? asCar(car) : 0;
    this._laps = LAP_CHOICES.includes(laps) ? laps : 3;
    this._bots = Number.isInteger(bots) ? Math.max(0, Math.min(MAX_RACERS - 1, bots)) : MAX_RACERS - 1;
    this._debug = params.has('debug');
    this._hud = new HudFeed(options.view, options.game, this._laps);
    this._remote = new RemoteTrucks(options.game.race, options.app.ticker);

    this._library = new Library(localStore());
    this._library.onChange = () => this._libraryChanged();
    this._pinLines();

    const opened = decodeTrack(params.get('track') ?? '', params.get('tn') ?? undefined);
    const r = Number.parseInt(params.get('r') ?? '', 10);

    if (!isTrackError(opened) && !opened.builtIn) {
      this._transient = opened;
      this._transientRot = r >= 0 && r <= 3 ? (r as Rot) : null;
    }

    this.ui = options.createUI(this);
    this._sound = this.ui.soundOn ?? true;
    this._app.stage.addChild(this.ui.container);
    this._audio.setSound(this._sound);
    this.ui.setAudio(this._audio.context, this._audio.uiOutput);
    this._game.onTrackBuilt = (def) =>
      this.ui.setTrack(trackOutline(this._game.course.route, def.builtIn ? undefined : this._rotFor(def)));
    this._game.onLineImproved = (code) => this._lineImproved(code);
    this._game.controls.stick = this.ui.stick;
    this._game.race.autodrive = params.has('autodrive');

    const race = this._race;
    const onImpact = race.onImpact;
    const onBoost = race.onBoost;
    const onLap = race.onLap;
    const onFinish = race.onFinish;
    const onRespawn = race.onRespawn;

    race.onImpact = (impact) => {
      onImpact?.(impact);
      this._onImpact(impact);
      if (impact.racer === race.local && !impact.other) this._trailEvent = 1;
    };
    race.onBoost = (racer) => {
      onBoost?.(racer);
      this._onBoost(racer);
    };
    race.onLap = (racer, lapTime) => {
      onLap?.(racer, lapTime);
      this._onLap(racer, lapTime, false);
    };
    race.onFinish = (racer) => {
      onFinish?.(racer);
      this._onLap(racer, racer.progress.lastLap, true);
    };
    race.onRespawn = (racer) => {
      onRespawn?.(racer);
      if (racer !== race.local) return;

      this.ui.callout({ kind: 'backOnTrack' });
      this._trailEvent = 2;
    };
    this._game.onCountdown = this._onCountdown;
    this._game.onGo = this._onGo;

    this._app.ticker.add(this._before, null, UPDATE_PRIORITY.HIGH);
    this._app.ticker.add(this._after, null, UPDATE_PRIORITY.LOW);
    window.addEventListener('keydown', this._onKey);
    this._app.canvas.addEventListener('pointerdown', this._onPointer, true);
    window.addEventListener('pointerdown', this._onPointer, true);
    window.addEventListener('popstate', this._onPopState);

    this._unsubBridge = ohmygameBridge.subscribe(() => this._onCloudUpdate());
    void ohmygameBridge.start();
  }

  public open(): void {
    const params = this._params;
    const code = params.get('track');

    this._game.showAttract();

    if (code !== null) {
      const def = decodeTrack(code);

      if (isTrackError(def)) this.ui.toast({ kind: 'notice', text: trackErrorCopy(def) });
    }

    const busy = params.has('solo') || params.has('race');

    if (!busy && params.has('editor')) {
      this._openEditorAtBoot();
    } else if (!busy && params.has('leaderboard')) {
      this.openLeaderboard();
    } else if (!busy && code && params.has('from') && this._transient) {
      this._link = { def: this._transient, from: cleanTrackName(params.get('from')), rot: this._transientRot };
      this._home = 'trackLink';
      this._show();
    } else if (busy) {
      this.quickRace();
    } else {
      this._show();
    }
  }

  public get hud(): Readonly<HudFrame> {
    return this._hud.frame;
  }

  // -- UiActions --

  public quickRace(): void {
    this._raceFrom = null;
    void this._begin();
  }

  public openLeaderboard(): void {
    if (this.session) return;
    this._home = 'leaderboard';
    this._link = null;
    this._show();
  }

  public setName(name: string): void {
    const clean = name.replace(UNSHOWN_CHARACTERS, '').trim().slice(0, NAME_LENGTH);

    if (!clean) return;

    this._name = clean;
    write(STORE.name, clean);
    this.session?.setName(clean);
    this._dirty = true;
    ohmygameBridge.scheduleCloudSync();
  }

  public setSound(on: boolean): void {
    this._sound = on;
    this._audio.setSound(on);
  }

  public setCar(car: CarColor): void {
    this._car = asCar(car);
    write(STORE.car, String(this._car));
    this.session?.setCar(this._car);
    this._dirty = true;
    ohmygameBridge.scheduleCloudSync();
  }

  public setReady(ready: boolean): void {
    this.session?.setReady(ready);
  }

  public setLaps(laps: number): void {
    const current = this.session?.state.laps ?? this._laps;
    const choice = LAP_CHOICES.includes(laps)
      ? laps
      : laps > current
        ? LAP_CHOICES.find((c) => c >= laps)
        : LAP_CHOICES.findLast((c) => c <= laps);

    if (choice === undefined || choice === current) return;

    this._laps = choice;
    write(STORE.laps, String(choice));
    this.session?.setLaps(choice);
    ohmygameBridge.scheduleCloudSync();
  }

  public start(force: boolean): void {
    this.session?.start(force);
  }

  public rematch(): void {
    const session = this.session;

    if (!session?.isHost) return;

    session.rematch();
    session.start(true);
  }

  public endRace(): void {
    const session = this.session;

    if (!session?.isHost) return;

    if (this._paused) this.resume();

    session.endRace();
  }

  public pause(): void {
    const session = this.session;
    const phase = session?.phase;

    if (!session || (phase !== 'countdown' && phase !== 'racing') || this._paused) return;

    this._paused = true;
    this._game.inputHeld = true;
    session.pause(true);
    this._game.setPaused(true);
    this._show();
  }

  public resume(): void {
    if (!this._paused) return;

    this._paused = false;
    this._game.inputHeld = false;
    this.session?.pause(false);
    this._game.setPaused(false);
    this._show();
  }

  public respawn(): void {
    const local = this._race.local;

    if (this._paused) this.resume();
    if (local && this._game.phase === 'racing' && !local.progress.finished) this._race.respawn(local.id);
  }

  public restart(): void {
    const session = this.session;

    if (!session) return;

    if (this._paused) this.resume();

    session.rematch();
    session.start(true);
  }

  public leave(): void {
    this._ticket++;
    this._home = 'title';
    this._link = null;
    void this._end().then(() => {
      this._showSelected();
      this._show();
    });
  }

  public cycleCamera(): void {
    this._game.rig.cycleMode();
  }

  public spectateNext(): void {
    this._game.cycleSpectate();
  }

  // -- Tracks --

  public openTracks(_mode: 'library'): void {
    if (this.session) return;

    this._home = 'tracks';
    this._link = null;
    this._tracksFocus = '';
    this._show();
  }

  public closeTracks(): void {
    if (this.session) return;

    this._home = 'title';
    this._link = null;
    this._showSelected();
    this._show();
  }

  public selectTrack(id: string): void {
    const def = this._entryDef(id);

    if (!def) return;

    this._library.select(id);
    this._transient = null;
    this._game.lines.prefetch(def);
    ohmygameBridge.scheduleCloudSync();
    this._show();
  }

  public newTrack(start: NewTrack): void {
    if (this.session) return;

    const doc = start === 'shuffle' ? shuffle(Math.floor(Math.random() * 2 ** 31)) : template(start);
    const entry = this._library.create(doc, {
      name: start === 'nightrun' ? 'Night Run remix' : trackName(),
      author: this._name,
      rot: placement(doc).rot,
    });

    if (!this._keep(entry)) return;

    this._editor = { entry, history: 'fresh' };
    this._home = 'editor';
    this._prefetchSoon(entry);
    this._show();
  }

  public editTrack(id: string): void {
    if (id === BASE_ID) {
      this._ticket++;
      void this._end().then(() => this.newTrack('nightrun'));

      return;
    }

    const entry = this._library.get(id);

    if (!entry) return;

    this._ticket++;
    void this._end().then(() => {
      this._editor = { entry, history: 'restore' };
      this._home = 'editor';
      this._link = null;
      this._prefetchSoon(entry);
      this._show();
    });
  }

  public closeEditor(): void {
    const entry = this._editor?.entry ?? null;
    const def = entry ? entryTrack(entry) : null;

    if (def) this._game.lines.prefetch(def);

    if (entry && def) {
      this._library.select(entry.id);
      this._transient = null;
      ohmygameBridge.scheduleCloudSync();
    }

    this._tracksFocus = entry?.id ?? '';
    this._editor = null;
    this._home = 'tracks';
    this._show();
  }

  public saveTrack(entry: LibraryEntry): void {
    if (this._editor?.entry.id === entry.id) this._editor = { ...this._editor, entry };

    this._keep(entry);
    this._prefetchSoon(entry);
  }

  public deleteTrack(id: string): void {
    this._library.remove(id);
    this._pinLines();
    ohmygameBridge.scheduleCloudSync();
    this._show();
  }

  public duplicateTrack(id: string): void {
    const entry = this._library.get(id);

    if (!entry) return;

    const copy = this._library.create(entryDoc(entry), {
      name: `${entry.name} copy`.slice(0, 24),
      author: this._name,
      rot: entry.rot,
    });

    if (this._keep(copy)) {
      this.ui.toast({ kind: 'notice', text: tr(`已复制赛道：${copy.name}。`, `Made a copy: ${copy.name}.`) });
    }

    this._show();
  }

  public raceTrack(id: string, bots: boolean): void {
    const def = this._entryDef(id);

    if (!def) {
      this.ui.toast({
        kind: 'notice',
        text: tr('请先在赛道工坊中将赛道闭合后再开始竞速。', 'Close the loop in the editor to race it.'),
      });

      return;
    }

    this._library.select(id);
    this._transient = null;
    this._raceFrom = id;
    this._trailLap = [];
    this._trailLapOf = 0;
    this._link = null;
    this._home = 'title';
    this._game.setTrack(def);
    ohmygameBridge.scheduleCloudSync();
    void this._begin(bots ? this._bots : 0);
  }

  public async shareTrack(id: string): Promise<'shared' | 'copied'> {
    const entry = this._library.get(id);
    const def = entry ? entryTrack(entry) : null;

    if (!entry || !def) throw new Error('Only a finished track can be shared.');

    const link = trackLink(def, entry.author || this._name, entry.rot);

    if (this.ui.touchMode && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'NIGHT RUN', text: `Race my track ${def.name} in NIGHT RUN`, url: link });

        return 'shared';
      } catch {
        // fallback to clipboard
      }
    }

    await copyText(link);

    return 'copied';
  }

  public importTrack(text: string): string | null {
    const parsed = parseTrackText(text);

    if (!parsed) {
      this.ui.toast({ kind: 'notice', text: trackErrorCopy('characters') });

      return null;
    }

    const def = decodeTrack(parsed.code, parsed.name);

    if (isTrackError(def)) {
      this.ui.toast({ kind: 'notice', text: trackErrorCopy(def) });

      return null;
    }

    if (def.builtIn) {
      this.ui.toast({
        kind: 'notice',
        text: tr('这是官方默认雨夜赛道，已固定在赛道工坊首位。', "That's Night Run: it's always first in My tracks."),
      });

      return BASE_ID;
    }

    const had = this._library.byCode(def.code);

    if (had) {
      this.ui.toast({
        kind: 'notice',
        text: tr(`你的赛道工坊中已有此赛道：${had.name}。`, `You already have this track: ${had.name}.`),
      });

      return had.id;
    }

    const id = this._addShared(def, parsed.from, parsed.rot);

    if (id) this._show();

    return id;
  }

  public saveSharedTrack(): string | null {
    const link = this._link;
    const def = link ? link.def : this._game.course.def;

    if (def.builtIn) return BASE_ID;

    const had = this._library.byCode(def.code);

    if (had) return had.id;

    const id = link ? this._addShared(def, link.from, link.rot) : this._addShared(def, '', null);

    this._show();

    return id;
  }

  private _lapSeconds(code: string): number {
    const def = decodeTrack(code);

    if (isTrackError(def)) return 0;

    return this._game.lines.lapSeconds(def, def.builtIn ? BASE_ROUTE : new TrackRoute(def.cells));
  }

  public editing(open: boolean): void {
    this._game.setEditing(open);

    if (!open && !this.session) this._showSelected();
  }

  public destroy(): void {
    this._unsubBridge();
    void this._end();
    if (this._prefetchTimer !== null) clearTimeout(this._prefetchTimer);
    this._app.ticker.remove(this._before);
    this._app.ticker.remove(this._after);
    window.removeEventListener('keydown', this._onKey);
    this._app.canvas.removeEventListener('pointerdown', this._onPointer, true);
    window.removeEventListener('pointerdown', this._onPointer, true);
    window.removeEventListener('popstate', this._onPopState);
    this._game.onCountdown = null;
    this._game.onGo = null;
    this._game.onLineImproved = null;
    this._game.controls.stick = null;
    this.ui.destroy();
  }

  // -- Cloud Sync --

  private _onCloudUpdate(): void {
    if (!this._params.has('name')) {
      const savedName = read(STORE.name);
      if (savedName) this._name = savedName.replace(UNSHOWN_CHARACTERS, '').slice(0, NAME_LENGTH) || this._name;
    }
    if (!this._params.has('car')) {
      const savedCar = Number.parseInt(read(STORE.car) ?? '', 10);
      if (Number.isInteger(savedCar)) this._car = asCar(savedCar);
    }
    if (!this._params.has('laps')) {
      const savedLaps = Number.parseInt(read(STORE.laps) ?? '', 10);
      if (LAP_CHOICES.includes(savedLaps)) this._laps = savedLaps;
    }
    this._library.refreshSelection();
    this._libraryChanged();
  }

  // -- Tracks, inside --

  private _selectedDef(): TrackDef {
    if (this._transient) return this._transient;

    return this._entryDef(this._selectedId()) ?? BASE_TRACK;
  }

  private _selectedId(): string {
    const id = this._library.selected;

    return this._entryDef(id) ? id : BASE_ID;
  }

  private _entryDef(id: string): TrackDef | null {
    if (id === BASE_ID) return BASE_TRACK;

    const entry = this._library.get(id);

    return entry ? entryTrack(entry) : null;
  }

  private _showSelected(): void {
    if (this.session) return;

    const def = this._selectedDef();
    const now = this._game.course.def;

    if (def.code !== now.code || def.name !== now.name) this._game.setTrack(def);
  }

  private _rotFor(def: TrackDef): Rot {
    if (def.builtIn) return 0;

    const entry = this._library.byCode(def.code);

    if (entry) return entry.rot;
    if (this._link?.def.code === def.code && this._link.rot !== null) return this._link.rot;
    if (this._transient?.code === def.code && this._transientRot !== null) return this._transientRot;

    return placement(fromTrack(def)).rot;
  }

  private _route(def: TrackDef): Route {
    if (def.builtIn) return BASE_ROUTE;

    let route = this._routes.get(def.code);

    if (!route) {
      route = new TrackRoute(def.cells);
      this._routes.set(def.code, route);
    }

    return route;
  }

  private _defCard(def: TrackDef, rot: Rot | null = null): TrackCard {
    if (def.builtIn) return this._baseCard();

    const entry = this._library.byCode(def.code);

    if (entry) return this._entryCard(entry);

    return this._readyCard(def, {
      id: '',
      author: '',
      from: this._link?.def.code === def.code ? this._link.from : '',
      rot: rot ?? this._rotFor(def),
    });
  }

  private _baseCard(): TrackCard {
    return this._readyCard(BASE_TRACK, { id: BASE_ID, author: '', from: '', rot: 0 });
  }

  private _entryCard(entry: LibraryEntry): TrackCard {
    const def = entryTrack(entry);

    if (def) return this._readyCard(def, { id: entry.id, author: entry.author, from: entry.from, rot: entry.rot });

    const outline = new Float32Array(entry.path.length * 2);

    entry.path.forEach((cell, i) => {
      outline[i * 2] = cellX(cell);
      outline[i * 2 + 1] = cellY(cell);
    });

    return {
      id: entry.id,
      code: null,
      name: entry.name,
      author: entry.author,
      from: entry.from,
      builtIn: false,
      ready: false,
      lengthM: 0,
      lapSeconds: 0,
      feel: 'Flowing',
      feelLevel: 1,
      corners: 0,
      best: 0,
      outline,
      rot: entry.rot,
      selected: false,
    };
  }

  private _readyCard(def: TrackDef, o: { id: string; author: string; from: string; rot: Rot }): TrackCard {
    const route = this._route(def);
    const f = feel(def.turns);
    const selected = this._transient
      ? this._transient.code === def.code && o.id === ''
      : o.id !== '' && o.id === this._selectedId();

    return {
      id: o.id,
      code: def.code,
      name: def.name,
      author: o.author,
      from: o.from,
      builtIn: def.builtIn,
      ready: true,
      lengthM: route.lapLength,
      lapSeconds: this._game.lines.lapSeconds(def, route),
      feel: f.word,
      feelLevel: f.level,
      corners: f.corners,
      best: this._library.best(def.code, this._laps),
      outline: planOutline(route, o.rot),
      rot: o.rot,
      selected,
    };
  }

  private _titleScreen(): Screen {
    const def = this._selectedDef();
    const entry = this._transient ? null : this._library.get(this._selectedId());
    const track = entry ? this._entryCard(entry) : this._defCard(def, this._transientRot);
    const hasTracks = this._library.list().length > 0;

    return { id: 'title', name: this._name, sound: this._sound, track, hasTracks, laps: this._laps };
  }

  private _tracksScreen(): Screen {
    const cards = [this._baseCard(), ...this._library.list().map((entry) => this._entryCard(entry))];

    return this._tracksFocus
      ? { id: 'tracks', mode: 'library', cards, focus: this._tracksFocus }
      : { id: 'tracks', mode: 'library', cards };
  }

  private _editable(): boolean {
    const id = this._raceFrom;

    return !!id && id !== BASE_ID && this.session?.mode === 'solo' && this._library.get(id) !== null;
  }

  private _keep(entry: LibraryEntry): boolean {
    const result = this._library.save(entry);

    if (result === 'full') {
      this.ui.toast({
        kind: 'notice',
        text: tr('赛道工坊容量已满，请先删除一条旧赛道。', 'Your library is full: delete a track first.'),
      });

      return false;
    }

    if (result === 'memory' && !this._warnedFull) {
      this._warnedFull = true;
      this.ui.toast({
        kind: 'notice',
        text: this._library.stored
          ? tr('浏览器存储空间已满，赛道仅保留至当前页面关闭。', "Couldn't save: this browser's storage is full.")
          : tr('本地存储受限，赛道仅保留至当前页面关闭。', 'Storage is blocked: tracks last until the page closes.'),
      });
    }

    this._pinLines();
    ohmygameBridge.scheduleCloudSync();

    return true;
  }

  private _lineImproved(code: string): void {
    const seconds = Math.round(this._lapSeconds(code));

    if (this._lapsShown.get(code) === seconds) return;

    this._lapsShown.set(code, seconds);

    if (this.session) return;

    const shown = this._home === 'tracks' || (this._home === 'trackLink' && this._link?.def.code === code);

    if (shown) this._show();
  }

  private _pinLines(): void {
    const codes = this._library.list().flatMap((entry) => (entry.code ? [entry.code] : []));
    const key = codes.join();

    if (key === this._pinned) return;

    this._pinned = key;
    this._game.lines.pin(codes);
  }

  private _prefetchSoon(entry: LibraryEntry): void {
    if (this._prefetchTimer !== null) clearTimeout(this._prefetchTimer);

    this._prefetchTimer = null;

    const def = entryTrack(entry);

    if (!def || def.builtIn) return;

    this._prefetchTimer = setTimeout(() => {
      this._prefetchTimer = null;
      if (this._editor?.entry.code === def.code) this._game.lines.prefetch(def, { persist: false });
    }, EDITOR_PREFETCH_MS);
  }

  private _addShared(def: TrackDef, from: string, rot: Rot | null): string | null {
    const doc = fromTrack(def, rot ?? undefined);
    const entry = this._library.create(doc, {
      name: def.name || trackName(),
      author: from,
      from,
      rot: placement(doc).rot,
    });

    return this._keep(entry) ? entry.id : null;
  }

  private _openEditorAtBoot(): void {
    const def = this._transient;

    if (def) {
      const id = this._library.byCode(def.code)?.id ?? this._addShared(def, '', this._transientRot);

      if (id) this.editTrack(id);

      return;
    }

    const last = [...this._library.list()].sort((a, b) => b.updated - a.updated)[0];

    if (last) this.editTrack(last.id);
    else this.newTrack('oval');
  }

  private _libraryChanged(): void {
    this._pinLines();

    if (this.session) return;

    if (this._home === 'title') this._showSelected();
    if (
      this._home === 'title' ||
      this._home === 'tracks' ||
      this._home === 'trackLink' ||
      this._home === 'leaderboard'
    ) {
      this._show();
    }
  }

  private _sampleTrail(session: Session): void {
    const id = this._raceFrom;
    const local = this._race.local;

    if (!id || id === BASE_ID || session.mode !== 'solo' || !local) return;
    if (session.phase !== 'racing') return;

    const now = performance.now();

    if (local.progress.lap > 0 && this._trailLap.length > 0 && this._trailLapOf !== local.progress.lap) {
      this._closeTrailLap(id);
    }

    this._trailLapOf = local.progress.lap;

    if (now - this._trailAt < TRAIL_EVERY_MS) return;

    this._trailAt = now;

    const pose = local.pose;

    this._trailLap.push(pose.x, pose.z, Math.min(1, Math.abs(pose.speed) / TRAIL_FAST), this._trailEvent);
    this._trailEvent = 0;
  }

  private _closeTrailLap(id: string): void {
    const entry = this._library.get(id);
    const samples = this._trailLap;

    this._trailLap = [];

    if (!entry) return;

    const place = placement(entryDoc(entry) as TrackDoc);
    const out = new Float32Array(samples.length);

    for (let i = 0; i + 3 < samples.length; i += 4) {
      const [bx, by] = toBoard(samples[i] / CELL - 0.5, samples[i + 1] / CELL - 0.5, place);

      out[i] = bx;
      out[i + 1] = by;
      out[i + 2] = samples[i + 2];
      out[i + 3] = samples[i + 3];
    }

    this._trail = { id, data: out };
  }

  // -- Sessions --

  private async _loadNet(): Promise<typeof NetModule> {
    this._net ??= await import('./net/session');

    return this._net;
  }

  private async _begin(botCount = this._bots): Promise<void> {
    const ticket = ++this._ticket;

    try {
      const net = await this._loadNet();

      await this._end();

      const track = this._game.course.def;
      const options = { name: this._name, car: this._car, laps: this._laps, track: track.code, trackName: track.name };
      const session = await net.startSolo(options);

      if (ticket !== this._ticket) {
        await session.leave();
        return;
      }

      this._attach(session);

      for (let i = 0; i < botCount; i++) session.addBot((this._car + 1 + i) % MAX_RACERS);
      session.start(true);
    } catch (error) {
      console.error(error);
      this.ui.toast({ kind: 'notice', text: (error as Error).message });
      this._home = 'title';
      this._show();
    }
  }

  private _attach(session: Session): void {
    const callbacks = session.callbacks;

    this.session = session;
    this._initial = true;
    this._phaseSeen = '';
    this._raceSeen = -1;
    this._resultsSeen = 0;
    this._resultsShown = false;
    this._resultsAt = 0;
    this._paused = false;
    this._clockSeen = session.clockSynced;
    this._race.clear();
    this._game.slowMotion = true;
    this._game.lines.setSearching(true);

    const bind = (unbind: () => void): void => {
      this._unbind.push(unbind);
    };
    const dirty = (): void => {
      this._dirty = true;
    };

    bind(
      callbacks.onAdd('racers', (seat: Seat, id: string) => {
        this._seatUnbind.get(id)?.();

        const unbinds = [
          callbacks.listen(seat, 'name', dirty),
          callbacks.listen(seat, 'car', dirty),
          callbacks.listen(seat, 'ready', dirty),
          callbacks.listen(seat, 'connected', dirty),
          callbacks.listen(seat, 'spectator', dirty),
          callbacks.listen(seat, 'grid', dirty),
        ];

        this._seatUnbind.set(id, () => unbinds.forEach((unbind) => unbind()));
        this._dirty = true;
      }),
    );
    bind(
      callbacks.onRemove('racers', (_seat: Seat, id: string) => {
        this._seatUnbind.get(id)?.();
        this._seatUnbind.delete(id);
        this._dirty = true;
      }),
    );

    for (const field of [
      'phase',
      'race',
      'laps',
      'track',
      'trackName',
      'hostId',
      'lobbyAt',
      'endAt',
      'joining',
    ] as const) {
      bind(callbacks.listen(field, dirty));
    }

    bind(callbacks.onAdd('results', dirty));
    bind(
      session.on('fx', ({ id, kind, power, target }) => {
        if (this._game.remoteFx(id, kind, power, target)) this._impact = Math.max(this._impact, power);
      }),
    );
    bind(session.on('notice', ({ text }) => this.ui.toast({ kind: 'notice', text })));
    bind(session.onClosed((reason) => this._closed(reason)));

    this._initial = false;
    this._sync();
  }

  private _detach(): void {
    for (const unbind of this._unbind) unbind();
    for (const unbind of this._seatUnbind.values()) unbind();

    this._unbind = [];
    this._seatUnbind.clear();
    this.session = null;
    this._paused = false;
    this._game.lines.setSearching(true);
    this._game.inputHeld = false;
    this._game.setPaused(false);
    this._audio.duck(false);
  }

  private async _end(): Promise<void> {
    const session = this.session;

    if (!session) return;

    this._detach();
    await session.leave();
    this._game.showAttract();
  }

  private _closed(reason: CloseReason): void {
    if (reason === 'left') return;
    this._detach();
    this._home = 'title';
    this._game.showAttract();
    this._showSelected();
    this._show();
  }

  private _reconcile(): void {
    const session = this.session!;
    const seats = session.state.racers;
    const race = this._race;
    const me = session.sessionId;

    for (let i = race.racers.length - 1; i >= 0; i--) {
      const truck = race.racers[i];
      const seat = seats.get(truck.id);

      if (!seat || seat.spectator || truck.kind !== this._kindOf(truck.id, seat)) race.removeRacer(truck.id);
    }

    for (const [id, seat] of seats) {
      if (seat.spectator) continue;

      let truck = race.getRacer(id);

      if (!truck) {
        truck =
          race.addRacer({ id, kind: this._kindOf(id, seat), color: seat.car, name: seat.name, grid: seat.grid }) ??
          undefined;

        if (truck && !this._initial && this._phaseSeen === 'lobby') this._game.dropIn(truck);
      }

      if (!truck) continue;

      race.setGhost(id, this._absent(session, seat));

      if (truck.color !== seat.car) {
        race.setColor(id, seat.car);

        if (this._phaseSeen === 'lobby') this._game.repainted(truck, id === me);
      }

      truck.name = seat.name;
      race.setGrid(id, seat.grid);
    }
  }

  private _absent(session: Session, seat: Seat): boolean {
    if (!seat.isBot && !seat.connected) return true;
    if (session.phase !== 'racing' || !session.clockSynced) return false;

    return session.serverNow() - Math.max(seat.pose.t, session.state.goAt) > STALLED_POSE_MS;
  }

  private _ghostStalled(session: Session): void {
    const racers = this._race.racers;
    const seats = session.state.racers;

    for (let i = 0; i < racers.length; i++) {
      const truck = racers[i];
      const seat = truck.kind === 'remote' ? seats.get(truck.id) : undefined;

      if (seat) this._race.setGhost(truck.id, this._absent(session, seat));
    }
  }

  private _kindOf(id: string, seat: Seat): 'local' | 'bot' | 'remote' {
    const session = this.session!;

    if (id === session.sessionId) return 'local';

    return seat.isBot && session.isHost ? 'bot' : 'remote';
  }

  private _sync(): void {
    const session = this.session;

    this._dirty = false;

    if (!session) return;

    const state = session.state;
    const phase = session.phase;

    if (!this._ensureTrack(session)) return;

    this._reconcile();

    const newRace = state.race !== this._raceSeen;

    if (phase !== this._phaseSeen || (newRace && phase !== 'lobby')) {
      const was = this._phaseSeen;

      this._phaseSeen = phase;
      this._raceSeen = state.race;

      if (phase === 'lobby') {
        this._resultsShown = false;
        this._audio.duck(false);
        this.resume();
        this._game.showLobby('start');
      } else if (phase === 'countdown') {
        this._newRace();
        this._game.startCountdown(this._localTime(state.goAt), state.laps);
        this._audio.duck(true);
        this._watchLeader();
      } else if (phase === 'racing' && (was !== 'countdown' || newRace)) {
        this._newRace();
        this._game.watchRace(state.laps, session.raceTime() / 1000);
        this._resumeLocal();
        this._watchLeader();
      }
    }

    this._results();

    if (phase === 'results' && !this._resultsShown) {
      const at = this._finishedAt > 0 ? this._finishedAt + FINISH_MOMENT_MS : 0;

      if (performance.now() >= at) {
        const order: string[] = [];
        let finished = false;

        for (const result of state.results) {
          if (result.time > 0) order.push(result.id);
          if (result.time > 0 && !result.projected) finished = true;
        }

        this._resultsShown = true;
        this._resultsAt = 0;
        this._paused = false;
        this._game.setPaused(false);
        this._game.inputHeld = false;
        this._game.showResults(order, finished);
      } else {
        this._resultsAt = at;
      }
    }

    this._show();
  }

  private _ensureTrack(session: Session): boolean {
    const state = session.state;
    const code = roomTrackCode(state.track);

    if (code === this._game.course.def.code) return true;

    const def = decodeTrack(code, state.trackName);

    if (isTrackError(def)) {
      session.trackFailed(code);
      this.leave();
      return false;
    }

    this._game.setTrack(def, { abortRace: true });
    return true;
  }

  private _newRace(): void {
    const session = this.session!;

    this._hud.reset(session.state.laps);
    this._finishedAt = 0;
    this._resultsShown = false;
    this._resultsAt = 0;
    this._myBestLap = 0;
    this._placeHeld = 0;
    this._place = 0;
    this._placeSince = 0;
    this._wrongWay = false;
    this._soloEndAt = 0;
    this._resultsSeen = session.state.results.length;
  }

  private _resumeLocal(): void {
    const session = this.session!;
    const local = this._race.local;
    const me = session.me;

    if (!local || !me || (me.lap === 0 && me.progress <= 0)) return;

    const pose = me.pose;
    const distance = (me.lap + me.progress) * this._game.course.route.lapLength;

    this._race.resume(local.id, pose.x, pose.y, pose.z, pose.yaw, distance, me.lap);
  }

  private _watchLeader(): void {
    const session = this.session!;

    if (!session.me?.spectator) return;

    let first = '';
    let best = Infinity;

    for (const [id, seat] of session.state.racers) {
      if (!seat.spectator && seat.rank > 0 && seat.rank < best) {
        best = seat.rank;
        first = id;
      }
    }

    this._game.spectate(first || null);
  }

  private _results(): void {
    const session = this.session!;
    const state = session.state;
    const results = state.results;
    const racing = session.phase === 'racing';

    for (; this._resultsSeen < results.length; this._resultsSeen++) {
      const result = results[this._resultsSeen];
      const place = this._resultsSeen + 1;

      if (result.id === session.sessionId) {
        if (!racing && !(this._finishedAt > 0 && result.time > 0 && !result.projected)) continue;

        const def = this._game.course.def;
        const personalBest = result.time > 0 && this._library.offerBest(def.code, state.laps, result.time);

        if (result.time > 0 && !result.projected) {
          if (def.builtIn) ohmygameBridge.submitBaseRaceTime(state.laps, result.time);
          else if (personalBest) ohmygameBridge.scheduleCloudSync();
        }

        this.ui.callout({ kind: 'finished', place, time: result.time, personalBest });
      } else if (racing && !this._finishedAt) {
        this.ui.callout({
          kind: 'someoneFinished',
          name: result.name,
          place,
          closesAt: state.endAt > 0 ? this._localTime(state.endAt) : 0,
        });
      }
    }
  }

  private _localTime(roomTime: number): number {
    return performance.now() + (roomTime - this.session!.serverNow());
  }

  private _role(): Role {
    const session = this.session;

    if (!session) return 'solo';
    if (session.me?.spectator) return 'spectator';

    return 'solo';
  }

  private _show(): void {
    if (this._home === 'editor' || this._home === 'tracks' || this._home === 'trackLink') {
      this._loadNet().catch(() => undefined);
    }

    const screen = this._screenNow();
    const race = screen.id === 'race' ? `${screen.role} ${screen.spectating} ${screen.laps}` : '';

    this.screen = screen.id;

    if (race && race === this._raceShown) return;

    this._raceShown = race;
    this.ui.show(screen);
    this._syncBack();
  }

  private _syncBack(): void {
    const inside = !this.session && (this._home === 'tracks' || this._home === 'editor' || this._home === 'leaderboard');
    const guarded = (history.state as { nightRun?: boolean } | null)?.nightRun === true;

    if (inside && !guarded) history.pushState({ nightRun: true }, '');
    else if (!inside && guarded) {
      this._unguarding = true;
      history.back();
    }
  }

  private readonly _onPopState = (): void => {
    if (this._unguarding) {
      this._unguarding = false;
      return;
    }

    if (!this.session && (this._home === 'tracks' || this._home === 'editor' || this._home === 'leaderboard')) {
      this._navigate('back');
    }

    this._syncBack();
  };

  private _screenNow(): Screen {
    const session = this.session;

    if (!session) {
      switch (this._home) {
        case 'tracks':
          return this._tracksScreen();
        case 'leaderboard':
          return {
            id: 'leaderboard',
            bestRace3Ms: this._library.best('', 3),
            bestLapMs: ohmygameBridge.getBestBaseSingleLap(),
          };
        case 'editor':
          if (this._editor) {
            const { entry, history } = this._editor;
            const trail = this._trail?.id === entry.id ? this._trail.data : null;

            return { id: 'editor', entry, history, trail, laps: this._laps };
          }
          return this._titleScreen();
        case 'trackLink':
          if (this._link) {
            const link = this._link;
            const saved = link.def.builtIn || this._library.byCode(link.def.code) !== null;

            return { id: 'trackLink', card: this._defCard(link.def, link.rot), from: link.from, saved };
          }
          return this._titleScreen();
        default:
          return this._titleScreen();
      }
    }

    const state = session.state;
    const role = this._role();

    if (this._paused) {
      return { id: 'pause', role, sound: this._sound, editable: this._editable(), trackId: this._raceFrom ?? '' };
    }

    const phase = session.phase;

    if (phase === 'results' && this._resultsShown) return this._resultsScreen(role);

    return { id: 'race', role, spectating: !!session.me?.spectator, laps: state.laps };
  }

  private _resultsScreen(role: Role): Screen {
    const session = this.session!;
    const state = session.state;
    const rows: ResultRow[] = [];
    const winner = state.results.length > 0 ? state.results[0].time : 0;

    for (let i = 0; i < state.results.length; i++) {
      const result = state.results[i];

      rows.push({
        id: result.id,
        place: i + 1,
        name: result.name,
        car: asCar(result.car),
        isBot: result.isBot,
        isYou: result.id === session.sessionId,
        time: result.time,
        gap: i > 0 && result.time > 0 ? result.time - winner : 0,
        bestLap: result.bestLap,
        projected: result.projected,
      });
    }

    return {
      id: 'results',
      role,
      rows,
      editable: this._editable(),
      trackId: this._raceFrom ?? '',
    };
  }

  // -- Race moments --

  private readonly _onCountdown = (step: CountdownStep): void => {
    this.ui.countdown(step);

    if (step === 0) this._audio.duck(false);
  };

  private readonly _onGo = (launched: boolean): void => {
    if (launched) this.ui.callout({ kind: 'launchBoost' });
  };

  private _onLap(racer: Racer, lapTime: number, finished: boolean): void {
    const session = this.session;

    if (!session || racer.kind === 'remote') return;

    const lap = racer.progress.lap;
    const at = session.state.goAt + Math.round(racer.progress.lapStart * 1000);

    if (racer.kind === 'bot') {
      if (session.isHost) session.reportBotLap(racer.id, lap, at);
      return;
    }

    session.reportLap(lap, at);

    const ms = Math.round(lapTime * 1000);
    if (this._game.course.def.builtIn && ms >= minLapMs(this._game.course.route.lapLength)) {
      ohmygameBridge.recordBaseSingleLap(ms);
    }

    if (finished) {
      this._finishedAt = performance.now();
      this._wrong(false);
      this._soloEndAt = this._finishedAt + SOLO_RESULTS_AFTER_MS;
      return;
    }

    const split = this._myBestLap > 0 ? ms - this._myBestLap : null;
    let fastest = this._myBestLap > 0 ? this._myBestLap : Infinity;

    for (const [id, seat] of session.state.racers) {
      if (id !== session.sessionId && seat.bestLap > 0) fastest = Math.min(fastest, seat.bestLap);
    }

    this.ui.callout({ kind: 'lap', lap, split });

    if (fastest !== Infinity && ms < fastest) this.ui.callout({ kind: 'lapRecord', time: ms });
    if (lap === session.state.laps - 1) this.ui.callout({ kind: 'finalLap' });

    this._myBestLap = this._myBestLap > 0 ? Math.min(this._myBestLap, ms) : ms;
  }

  private _onBoost(racer: Racer): void {
    const session = this.session;

    if (!session) return;

    if (racer === this._race.local) {
      session.fx('boost', 1);
      this.ui.callout({ kind: 'ultraBoost' });
    } else if (racer.kind === 'bot' && session.isHost) {
      session.botFx(racer.id, 'boost', 1);
    }
  }

  private _onImpact(impact: Readonly<RaceImpact>): void {
    const session = this.session;
    const racer = impact.racer;
    const other = impact.other;
    const power = Math.min(1, impact.strength / FULL_IMPACT);
    const subject = this._game.subject;

    if (racer === subject || other === subject) this._impact = Math.max(this._impact, power);

    if (!session || !racer) return;

    if (other) {
      this._bump(session, racer, other, power);
      return;
    }

    if (racer === this._race.local) session.fx('wall', power);
    else if (racer.kind === 'bot' && session.isHost) session.botFx(racer.id, 'wall', power);
  }

  private _bump(session: Session, a: Racer, b: Racer, power: number): void {
    const mine = a.kind === 'remote' ? b : a;
    const theirs = mine === a ? b : a;

    if (mine.kind === 'remote' || theirs.kind !== 'remote') return;

    if (mine === this._race.local) session.fx('bump', power, theirs.id);
    else if (mine.kind === 'bot' && session.isHost) session.botFx(mine.id, 'bump', power, theirs.id);
  }

  private _wrong(on: boolean): void {
    if (on === this._wrongWay) return;

    this._wrongWay = on;
    this.ui.callout({ kind: 'wrongWay', on });
  }

  // -- Frame --

  private readonly _before = (): void => {
    if (this._resultsAt > 0 && performance.now() >= this._resultsAt) {
      this._resultsAt = 0;
      this._dirty = true;
    }

    if (this._dirty) this._sync();

    const session = this.session;

    if (!session) return;

    if (session.clockSynced !== this._clockSeen) {
      this._clockSeen = session.clockSynced;
      this._dirty = true;
    }

    const phase = session.phase;
    const game = this._game;

    if (phase === 'countdown' && game.phase === 'countdown') game.goAt = this._localTime(session.state.goAt);
    if (phase === 'countdown' || phase === 'racing') this._remote.update(session, this._raceSeen);
    if (phase === 'racing') this._ghostStalled(session);
  };

  private readonly _after = (): void => {
    const app = this._app;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dt = Math.min(app.ticker.deltaMS / 1000, 1 / 20);

    if (width !== this._width || height !== this._height) {
      this._width = width;
      this._height = height;
      this.ui.layout(width, height, this._resolution);
    }

    this._pad();
    this._audio.music.setPaused(this._paused);

    const session = this.session;

    if (session) {
      this._sendPoses(session);
      this._watchRace(session);
      this._sampleTrail(session);
    }

    if (this._race.racers.length > 0) {
      this._hud.fill(session, this._impact, width, height);
      this.ui.updateHud(this._hud.frame, dt);
    }

    this._impact = 0;
  };

  private _sendPoses(session: Session): void {
    const phase = session.phase;

    if ((phase !== 'countdown' && phase !== 'racing') || this._game.paused) return;

    const race = this._race;
    const local = race.local;
    const lap = this._game.course.route.lapLength;

    if (local) session.sendPose(report(local, lap));

    if (!session.isHost) return;

    for (let i = 0; i < race.racers.length; i++) {
      const truck = race.racers[i];

      if (truck.kind === 'bot') session.sendBotPose(truck.id, report(truck, lap));
    }
  }

  private _watchRace(session: Session): void {
    const local = this._race.local;
    const me = session.me;

    if (session.phase !== 'racing' || !local || !me) return;

    const finished = local.progress.finished;

    this._wrong(!finished && local.progress.wrongWay);
    this._watchPlace(me.rank, finished);

    if (this._soloEndAt > 0 && performance.now() >= this._soloEndAt) {
      this._soloEndAt = 0;
      session.endRace();
    }
  }

  private _watchPlace(rank: number, finished: boolean): void {
    const now = performance.now();

    if (rank !== this._place) {
      this._place = rank;
      this._placeSince = now;
    }

    if (rank === 0 || rank === this._placeHeld || now - this._placeSince < PLACE_SETTLE_MS) return;

    if (this._placeHeld > 0 && rank < this._placeHeld && !finished) {
      this.ui.callout({ kind: 'positionGained', by: this._placeHeld - rank });
    }

    this._placeHeld = rank;
  }

  // -- Input --

  private _inRace(): boolean {
    return !this._paused && this.screen === 'race';
  }

  private readonly _onKey = (e: KeyboardEvent): void => {
    if (e.metaKey || e.ctrlKey || e.altKey || SYSTEM_KEY.test(e.code)) return;

    this._audio.unlock();
    this.ui.setInputMode('keys');

    const target = e.target as HTMLElement | null;

    if (e.defaultPrevented) return;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

    if (this._debug && e.code === 'KeyG' && !e.repeat) {
      this._game.rig.toggleDebug(document.body);
      return;
    }

    if (this._inRace()) {
      if (e.repeat) return;

      if (e.code === 'Escape') this.pause();
      else if (e.code === 'KeyC') this.cycleCamera();
      else if (e.code === 'KeyR') this.respawn();
      else if (e.code === 'KeyV') this.spectateNext();

      return;
    }

    const nav = MENU_KEYS[e.code];

    if (nav) this._navigate(nav);
  };

  private _navigate(nav: NavInput): void {
    if (this.ui.navigate(nav) || nav !== 'back') return;

    if (this._paused) this.resume();
    else if (!this.session && this._home !== 'title') this.leave();
  }

  private readonly _onPointer = (e: PointerEvent): void => {
    this._audio.unlock();

    if (e.pointerType === 'touch') this.ui.setInputMode('touch');
  };

  private _pad(): void {
    const controls = this._game.controls;

    if (this._home === 'editor' && !this.session) controls.poll();

    const pressed = controls.pressed;

    if (controls.padUsed) {
      this._audio.unlock();
      this.ui.setInputMode('keys');
    }

    const editing = this._home === 'editor' && !this.session;

    if (pressed === 0 && !editing) return;

    if (this._inRace()) {
      if (pressed & PAD.camera) this.cycleCamera();
      if (pressed & PAD.respawn) this.respawn();
      if (pressed & PAD.pause) this.pause();
      if (pressed & PAD.right && this.session?.me?.spectator) this.spectateNext();

      return;
    }

    if (pressed & PAD.pause && this._paused) {
      this.resume();
      return;
    }

    if (editing && this.ui.pad?.(controls.held, pressed)) return;

    for (const [bit, nav] of PAD_NAV) if (pressed & bit) this._navigate(nav);
  }
}

function report(truck: Racer, lap: number): PoseReport {
  const pose = truck.pose;
  const progress = truck.progress;
  const reversing = Math.abs(angleDelta(pose.yaw, pose.heading)) > Math.PI / 2 && pose.speed > 0.3;
  const round = (progress.distance - progress.lap * lap) / lap;

  _report.x = pose.x;
  _report.y = pose.y;
  _report.z = pose.z;
  _report.yaw = pose.yaw;
  _report.pitch = pose.pitch;
  _report.roll = pose.roll;
  _report.speed = reversing ? -pose.speed : pose.speed;
  _report.steer = pose.steer;
  _report.drift = pose.drift;
  _report.charge = pose.charge;
  _report.boosting = pose.boosting;
  _report.progress = Math.max(minProgress(lap), Math.min(1, round));

  return _report;
}

function trackOutline(route: Route, rot: Rot | undefined): { points: Float32Array; finishIndex: number; rot?: Rot } {
  const count = Math.ceil(route.lapLength);
  const points = new Float32Array(count * 2);
  const point = { x: 0, y: 0, z: 0 };

  for (let i = 0; i < count; i++) {
    route.point((i / count) * route.lapLength, 0, point);
    points[i * 2] = point.x;
    points[i * 2 + 1] = point.z;
  }

  return { points, finishIndex: 0, rot };
}

function planOutline(route: Route, rot: Rot): Float32Array {
  const count = Math.max(8, Math.ceil(route.lapLength / 2));
  const out = new Float32Array(count * 2);
  const point = { x: 0, y: 0, z: 0 };
  const place = { rot, dx: 0, dz: 0 };

  for (let i = 0; i < count; i++) {
    route.point((i / count) * route.lapLength, 0, point);

    const [x, y] = toBoard(point.x, point.z, place);

    out[i * 2] = x;
    out[i * 2 + 1] = y;
  }

  return out;
}

function trackLink(def: TrackDef, from: string, rot: Rot): string {
  const url = new URL(location.pathname, location.origin);

  url.searchParams.set('track', def.code);
  if (def.name) url.searchParams.set('tn', def.name);
  if (from) url.searchParams.set('from', from);
  url.searchParams.set('r', String(rot));

  return url.toString();
}

function parseTrackText(text: string): { code: string; name: string; from: string; rot: Rot | null } | null {
  const trimmed = text.trim();

  if (!trimmed) return null;

  const query = trimmed.includes('?') ? trimmed.slice(trimmed.indexOf('?') + 1) : '';
  const params = new URLSearchParams(query.split('#')[0]);
  const code = params.get('track') ?? (query ? null : trimmed.replace(/\s+/g, ''));

  if (code === null) return null;

  const r = Number.parseInt(params.get('r') ?? '', 10);

  return {
    code,
    name: params.get('tn') ?? '',
    from: cleanTrackName(params.get('from') ?? ''),
    rot: r >= 0 && r <= 3 ? (r as Rot) : null,
  };
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const field = document.createElement('textarea');

    field.value = text;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();

    const copied = document.execCommand('copy');

    field.remove();

    if (!copied) throw new Error('The browser would not copy.');
  }
}
