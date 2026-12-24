/**
 * Zero-dependency in-tab race session for Night Run single-player races and AI rivals.
 * Preserves deterministic ranking, pass hysteresis, lap timing, projected finish times, and pause clock.
 */

import { BASE_ROUTE, Route } from '../race/route';
import type { TrackDef } from '../track/code';
import { BASE_TRACK, cleanTrackName, decodeTrack, isTrackError, UNSHOWN_CHARACTERS } from '../track/code';
import {
  COUNTDOWN_MS,
  DEFAULT_LAPS,
  FINISH_GRACE_MS,
  LAP_CHOICES,
  MAX_RACERS,
  minLapMs,
  minProgress,
  NAME_LENGTH,
} from './messages';
import type { Broadcasts, FxKind, PoseMessage } from './messages';
import { RaceState, Result, Seat } from './schema';
import type { Phase } from './schema';

export type Mode = 'solo';
export type CloseReason = 'left';
export type ConnectionStatus = 'online';

export interface PoseReport {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  steer: number;
  drift: number;
  charge: number;
  boosting: boolean;
  progress: number;
}

export interface StartOptions {
  name?: string;
  car?: number;
  laps?: number;
  track?: string;
  trackName?: string;
}

const LOCAL_ID = 'local';
const TICK_MS = 50;
const BOT_IDS = ['bot1', 'bot2', 'bot3'] as const;
const BOT_NAMES = ['Viper', 'Nova', 'Blaze', 'Rook', 'Jinx', 'Comet'] as const;
const FUTURE_SLACK_MS = 250;
const WORLD_LIMIT = 10000;
const PROJECT_MAX_MS = 250;
const PASS_MARGIN = 0.5;
const PASS_HOLD_MS = 300;
const PROJECT_FROM = 1 / 4;

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const isCar = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < 4;
const wrapAngle = (angle: number): number => angle - Math.PI * 2 * Math.round(angle / (Math.PI * 2));

function cleanName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(UNSHOWN_CHARACTERS, '').replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH);
}

function byFinish(a: Seat, b: Seat): number {
  if (a.finishTime === 0 && b.finishTime === 0) return 0;
  if (a.finishTime === 0) return 1;
  if (b.finishTime === 0) return -1;
  return a.finishTime - b.finishTime;
}

type VoidFn = () => void;

export class SessionCallbacks {
  private readonly _racerAdd = new Set<(seat: Seat, id: string) => void>();
  private readonly _racerRemove = new Set<(seat: Seat, id: string) => void>();
  private readonly _resultAdd = new Set<(result: Result, index: number) => void>();
  private readonly _stateListeners = new Map<string, Set<VoidFn>>();
  private readonly _seatListeners = new WeakMap<Seat, Map<string, Set<VoidFn>>>();

  constructor(private readonly _state: RaceState) {}

  public onAdd(field: 'racers', fn: (seat: Seat, id: string) => void): VoidFn;
  public onAdd(field: 'results', fn: (result: Result, index: number) => void): VoidFn;
  public onAdd(
    field: 'racers' | 'results',
    fn: ((seat: Seat, id: string) => void) | ((result: Result, index: number) => void),
  ): VoidFn {
    if (field === 'racers') {
      const cb = fn as (seat: Seat, id: string) => void;
      this._racerAdd.add(cb);
      for (const [id, seat] of this._state.racers) cb(seat, id);
      return () => this._racerAdd.delete(cb);
    }
    const cb = fn as (result: Result, index: number) => void;
    this._resultAdd.add(cb);
    this._state.results.forEach((res, idx) => cb(res, idx));
    return () => this._resultAdd.delete(cb);
  }

  public onRemove(_field: 'racers', fn: (seat: Seat, id: string) => void): VoidFn {
    this._racerRemove.add(fn);
    return () => this._racerRemove.delete(fn);
  }

  public listen(field: keyof RaceState, fn: VoidFn): VoidFn;
  public listen(seat: Seat, field: keyof Seat, fn: VoidFn): VoidFn;
  public listen(a: keyof RaceState | Seat, b: VoidFn | keyof Seat, c?: VoidFn): VoidFn {
    if (typeof a === 'string') {
      const fn = b as VoidFn;
      let set = this._stateListeners.get(a);
      if (!set) {
        set = new Set();
        this._stateListeners.set(a, set);
      }
      set.add(fn);
      return () => set!.delete(fn);
    }
    const seat = a;
    const field = String(b);
    const fn = c!;
    let map = this._seatListeners.get(seat);
    if (!map) {
      map = new Map();
      this._seatListeners.set(seat, map);
    }
    let set = map.get(field);
    if (!set) {
      set = new Set();
      map.set(field, set);
    }
    set.add(fn);
    return () => set!.delete(fn);
  }

  public emitRacerAdded(id: string, seat: Seat): void {
    for (const fn of this._racerAdd) fn(seat, id);
  }

  public emitRacerRemoved(id: string, seat: Seat): void {
    for (const fn of this._racerRemove) fn(seat, id);
  }

  public emitResultAdded(result: Result, index: number): void {
    for (const fn of this._resultAdd) fn(result, index);
  }

  public emitState(field: keyof RaceState): void {
    const set = this._stateListeners.get(String(field));
    if (set) for (const fn of set) fn();
  }

  public emitSeat(seat: Seat, field: keyof Seat): void {
    const set = this._seatListeners.get(seat)?.get(String(field));
    if (set) for (const fn of set) fn();
  }
}

export class Session {
  public readonly mode: Mode = 'solo';
  public readonly code = '';
  public readonly sessionId = LOCAL_ID;
  public readonly state = new RaceState();
  public readonly callbacks: SessionCallbacks;

  private _route: Route = BASE_ROUTE;
  private readonly _epoch = performance.now();
  private _pausedMs = 0;
  private _pausedAt = 0;
  private _closed = false;
  private readonly _tickTimer: ReturnType<typeof setInterval>;
  private readonly _crossedAt = new Map<string, number>();
  private readonly _passingSince = new Map<string, number>();
  private readonly _distances = new Map<string, number>();
  private readonly _order: string[] = [];
  private readonly _raw: string[] = [];
  private readonly _closedHandlers = new Set<(reason: CloseReason) => void>();
  private readonly _broadcastHandlers = new Map<string, Set<(msg: unknown) => void>>();

  private readonly _byDistance = (a: string, b: string): number =>
    byFinish(this._seat(a), this._seat(b)) ||
    (this._distances.get(b) ?? 0) - (this._distances.get(a) ?? 0) ||
    this._seat(a).grid - this._seat(b).grid;

  private readonly _byRank = (a: string, b: string): number =>
    (this._seat(a).rank || MAX_RACERS + 1) - (this._seat(b).rank || MAX_RACERS + 1) ||
    this._raw.indexOf(a) - this._raw.indexOf(b);

  constructor(options: StartOptions = {}) {
    this.callbacks = new SessionCallbacks(this.state);
    this.state.hostId = LOCAL_ID;
    this.state.laps = LAP_CHOICES.includes(options.laps ?? NaN) ? (options.laps as number) : DEFAULT_LAPS;

    const def = typeof options.track === 'string' ? decodeTrack(options.track, cleanTrackName(options.trackName)) : BASE_TRACK;
    this._useTrack(isTrackError(def) ? BASE_TRACK : def);

    const player = new Seat();
    player.name = cleanName(options.name) || 'Driver 1';
    player.car = isCar(options.car) ? options.car : 0;
    player.grid = 0;
    player.ready = true;
    this.state.racers.set(LOCAL_ID, player);

    this._tickTimer = setInterval(() => this._tick(), TICK_MS);
  }

  public get phase(): Phase {
    return this.state.phase;
  }

  public get me(): Seat | undefined {
    return this.state.racers.get(LOCAL_ID);
  }

  public get isHost(): boolean {
    return true;
  }

  public get rtt(): number {
    return 0;
  }

  public get clockSynced(): boolean {
    return true;
  }

  public get paused(): boolean {
    return this.state.paused;
  }

  public serverNow(): number {
    const at = this.state.paused ? this._pausedAt : performance.now();
    return Math.round(at - this._epoch - this._pausedMs);
  }

  public raceTime(): number {
    return this.serverNow() - this.state.goAt;
  }

  public sample(_id?: string, _out?: unknown, _now?: number): boolean {
    return false;
  }

  public setName(name: string): void {
    const racer = this.state.racers.get(LOCAL_ID);
    const cleaned = cleanName(name);
    if (racer && cleaned && racer.name !== cleaned) {
      racer.name = cleaned;
      this.callbacks.emitSeat(racer, 'name');
    }
  }

  public setCar(car: number): void {
    const racer = this.state.racers.get(LOCAL_ID);
    if (!racer || !isCar(car) || racer.car === car) return;
    for (const [id, other] of this.state.racers) {
      if (id !== LOCAL_ID && other.car === car) {
        other.car = racer.car;
        this.callbacks.emitSeat(other, 'car');
      }
    }
    racer.car = car;
    this.callbacks.emitSeat(racer, 'car');
  }

  public setReady(ready: boolean): void {
    const racer = this.state.racers.get(LOCAL_ID);
    if (racer && this.state.phase === 'lobby') {
      racer.ready = ready;
      this.callbacks.emitSeat(racer, 'ready');
    }
  }

  public setLaps(laps: number): void {
    if (this.state.phase === 'lobby' && LAP_CHOICES.includes(laps) && this.state.laps !== laps) {
      this.state.laps = laps;
      this.callbacks.emitState('laps');
    }
  }

  public setTrack(code: string, name: string): void {
    if (this.state.phase !== 'lobby') return;
    const def = decodeTrack(code, cleanTrackName(name));
    if (!isTrackError(def) && def.code !== this.state.track) {
      this._useTrack(def);
      this.callbacks.emitState('track');
      this.callbacks.emitState('trackName');
    }
  }

  public trackFailed(_code: string): void {}

  public addBot(car = 0): void {
    if (this._closed || this.state.phase !== 'lobby') return;
    const id = BOT_IDS.find((key) => !this.state.racers.has(key));
    if (!id || this._racerCount() >= MAX_RACERS) return;

    const bot = new Seat();
    const names = new Set([...this.state.racers.values()].map((r) => r.name));
    bot.name = BOT_NAMES.find((n) => !names.has(n)) ?? id;
    bot.isBot = true;
    bot.ready = true;
    bot.car = this._freeCar(car);
    bot.grid = this._freeGrid();
    this.state.racers.set(id, bot);
    this.callbacks.emitRacerAdded(id, bot);
  }

  public removeBot(id = ''): void {
    if (this.state.phase !== 'lobby') return;
    let target = id;
    if (!target) {
      for (const [key, r] of this.state.racers) if (r.isBot) target = key;
    }
    const bot = this.state.racers.get(target);
    if (!bot?.isBot) return;
    this.state.racers.delete(target);
    this._crossedAt.delete(target);
    this._passingSince.delete(target);
    this._distances.delete(target);
    this.callbacks.emitRacerRemoved(target, bot);
  }

  public kick(id: string): void {
    this.removeBot(id);
  }

  public start(_force = false): void {
    if (this._closed || this.state.phase !== 'lobby' || this._racerCount() === 0) return;
    const state = this.state;
    const finished = state.results.map((r) => r.id);
    const lineup = [...state.racers.entries()]
      .filter(([, r]) => !r.spectator)
      .sort(([a], [b]) => (finished.indexOf(a) + 1 || 99) - (finished.indexOf(b) + 1 || 99));

    lineup.forEach(([, r], slot) => {
      const gridChanged = r.grid !== slot;
      r.grid = slot;
      r.rank = slot + 1;
      r.lap = 0;
      r.progress = 0;
      r.bestLap = 0;
      r.lastLap = 0;
      r.finishTime = 0;
      if (gridChanged) this.callbacks.emitSeat(r, 'grid');
    });

    this._crossedAt.clear();
    this._passingSince.clear();
    state.results.length = 0;
    state.race++;
    state.goAt = this.serverNow() + COUNTDOWN_MS;
    state.endAt = 0;
    state.lobbyAt = 0;
    state.phase = 'countdown';
    this.callbacks.emitState('race');
    this.callbacks.emitState('phase');
  }

  public rematch(): void {
    if (this._closed || this.state.phase === 'lobby') return;
    this.pause(false);
    this.state.phase = 'lobby';
    this.state.endAt = 0;
    this.state.lobbyAt = 0;
    this._crossedAt.clear();
    this.callbacks.emitState('phase');
  }

  public endRace(): void {
    if (!this._closed && this.state.phase === 'racing') {
      this._closeRace(this.serverNow());
    }
  }

  public pause(on: boolean): void {
    if (on === this.state.paused) return;
    if (on) this._pausedAt = performance.now();
    else this._pausedMs += performance.now() - this._pausedAt;
    this.state.paused = on;
  }

  public sendPose(pose: PoseReport): void {
    this._pose(this.state.racers.get(LOCAL_ID), { ...pose, t: this.serverNow() });
  }

  public sendBotPose(id: string, pose: PoseReport): void {
    const bot = this.state.racers.get(id);
    if (bot?.isBot) this._pose(bot, { ...pose, t: this.serverNow() });
  }

  public reportLap(lap: number, at: number = this.serverNow()): void {
    this._lap(LOCAL_ID, this.state.racers.get(LOCAL_ID), lap, at);
  }

  public reportBotLap(id: string, lap: number, at: number = this.serverNow()): void {
    const bot = this.state.racers.get(id);
    if (bot?.isBot) this._lap(id, bot, lap, at);
  }

  public fx(_kind: FxKind, _power = 1, _target = ''): void {}
  public botFx(_id: string, _kind: FxKind, _power = 1, _target = ''): void {}
  public simulateDrop(_ms: number): void {}

  public on<K extends keyof Broadcasts>(type: K, handler: (message: Broadcasts[K]) => void): VoidFn {
    let set = this._broadcastHandlers.get(String(type));
    if (!set) {
      set = new Set();
      this._broadcastHandlers.set(String(type), set);
    }
    const fn = handler as (msg: unknown) => void;
    set.add(fn);
    return () => set!.delete(fn);
  }

  public onClosed(handler: (reason: CloseReason) => void): VoidFn {
    this._closedHandlers.add(handler);
    return () => this._closedHandlers.delete(handler);
  }

  public onConnection(_handler: (status: ConnectionStatus) => void): VoidFn {
    return () => {};
  }

  public async leave(): Promise<void> {
    if (this._closed) return;
    this._closed = true;
    clearInterval(this._tickTimer);
    for (const fn of this._closedHandlers) fn('left');
    this._closedHandlers.clear();
    this._broadcastHandlers.clear();
  }

  private _useTrack(def: TrackDef): void {
    this.state.track = def.code;
    this.state.trackName = def.name;
    this._route = def.builtIn ? BASE_ROUTE : new Route(def.cells);
  }

  private _racerCount(): number {
    let count = 0;
    for (const r of this.state.racers.values()) if (!r.spectator) count++;
    return count;
  }

  private _freeGrid(): number {
    for (let slot = 0; slot < MAX_RACERS; slot++) {
      let taken = false;
      for (const r of this.state.racers.values()) if (!r.spectator && r.grid === slot) taken = true;
      if (!taken) return slot;
    }
    return 0;
  }

  private _freeCar(wanted: number): number {
    const start = isCar(wanted) ? wanted : 0;
    for (let i = 0; i < 4; i++) {
      const car = (start + i) % 4;
      let taken = false;
      for (const r of this.state.racers.values()) if (!r.spectator && r.car === car) taken = true;
      if (!taken) return car;
    }
    return start;
  }

  private _seat(id: string): Seat {
    return this.state.racers.get(id) as Seat;
  }

  private _pose(racer: Seat | undefined, msg: PoseMessage): void {
    if (!racer || racer.spectator) return;
    const { x, y, z } = msg;
    if (!finite(msg.t) || !finite(x) || !finite(y) || !finite(z) || !finite(msg.yaw)) return;
    if (Math.abs(x) > WORLD_LIMIT || Math.abs(y) > WORLD_LIMIT || Math.abs(z) > WORLD_LIMIT) return;

    const t = Math.round(clamp(msg.t, 0, this.serverNow() + FUTURE_SLACK_MS));
    const pose = racer.pose;
    if (t < pose.t) return;

    pose.t = t;
    pose.x = x;
    pose.y = y;
    pose.z = z;
    pose.yaw = wrapAngle(msg.yaw);
    pose.pitch = finite(msg.pitch) ? clamp(msg.pitch, -Math.PI, Math.PI) : 0;
    pose.roll = finite(msg.roll) ? clamp(msg.roll, -Math.PI, Math.PI) : 0;
    pose.speed = finite(msg.speed) ? clamp(msg.speed, -200, 200) : 0;
    pose.steer = finite(msg.steer) ? clamp(msg.steer, -1, 1) : 0;
    pose.drift = finite(msg.drift) ? clamp(msg.drift, 0, 1) : 0;
    pose.charge = finite(msg.charge) ? clamp(Math.round(msg.charge), 0, 3) : 0;
    pose.boosting = msg.boosting === true;

    if ((this.state.phase === 'racing' || this.state.phase === 'countdown') && racer.finishTime === 0) {
      racer.progress = finite(msg.progress)
        ? clamp(msg.progress, minProgress(this._route.lapLength), 1)
        : racer.progress;
    }
  }

  private _lap(id: string, racer: Seat | undefined, lap: number, at: number): void {
    const state = this.state;
    if (!racer || racer.spectator || state.phase !== 'racing' || racer.finishTime > 0) return;
    if (!Number.isInteger(lap) || !finite(at)) return;

    const done = Math.min(lap, state.laps);
    const laps = done - racer.lap;
    if (laps < 1) return;

    const crossedAt = Math.round(Math.min(at, this.serverNow()));
    const elapsed = crossedAt - (this._crossedAt.get(id) ?? state.goAt);
    if (crossedAt < state.goAt || elapsed < minLapMs(this._route.lapLength) * laps) return;

    const lapTime = Math.round(elapsed / laps);
    this._crossedAt.set(id, crossedAt);
    racer.lap = done;
    racer.progress = 0;
    racer.lastLap = lapTime;
    if (laps === 1) racer.bestLap = racer.bestLap > 0 ? Math.min(racer.bestLap, lapTime) : lapTime;

    if (done < state.laps) return;

    const results = state.results;
    const behind = results.length > 0 ? results[results.length - 1].time : 0;
    racer.finishTime = Math.max(1, crossedAt - state.goAt);
    if (racer.finishTime < behind) racer.finishTime = Math.round(this.serverNow() - state.goAt);
    racer.progress = 1;

    const result = this._makeResult(id, racer);
    results.push(result);
    this.callbacks.emitResultAdded(result, results.length - 1);

    if (state.endAt === 0) {
      state.endAt = this.serverNow() + FINISH_GRACE_MS;
      this.callbacks.emitState('endAt');
    }
  }

  private _makeResult(id: string, racer: Seat): Result {
    const res = new Result();
    res.id = id;
    res.name = racer.name;
    res.car = racer.car;
    res.isBot = racer.isBot;
    res.time = racer.finishTime;
    res.bestLap = racer.bestLap;
    return res;
  }

  private _tick(): void {
    if (this._closed || this.state.paused) return;
    const state = this.state;
    const now = this.serverNow();

    if (state.phase === 'countdown' && now >= state.goAt) {
      state.phase = 'racing';
      this.callbacks.emitState('phase');
    }

    if (state.phase === 'countdown' || state.phase === 'racing') {
      this._rank(now);
    }

    if (state.phase === 'racing') {
      if (this._everyoneFinished() || (state.endAt > 0 && now >= state.endAt)) {
        this._closeRace(now);
      }
    }
  }

  private _rank(now: number): void {
    const order = this._order;
    const raw = this._raw;
    order.length = 0;
    raw.length = 0;

    for (const [id, racer] of this.state.racers) {
      if (racer.spectator) {
        racer.rank = 0;
        continue;
      }
      this._distances.set(id, this._distance(racer, now));
      raw.push(id);
    }

    raw.sort(this._byDistance);
    order.push(...raw);
    order.sort(this._byRank);

    for (let i = 0; i < order.length; i++) {
      const id = order[i];
      if (raw.indexOf(id) < i) {
        if (!this._passingSince.has(id)) this._passingSince.set(id, now);
      } else {
        this._passingSince.delete(id);
      }
    }

    for (let pass = 1; pass < order.length; pass++) {
      for (let i = order.length - 1; i > 0; i--) {
        const back = order[i];
        const front = order[i - 1];
        if (raw.indexOf(back) > raw.indexOf(front) || !this._passes(back, front, now)) continue;
        order[i] = front;
        order[i - 1] = back;
      }
    }

    for (let i = 0; i < order.length; i++) {
      this._seat(order[i]).rank = i + 1;
    }
  }

  private _passes(back: string, front: string, now: number): boolean {
    const a = this._seat(back);
    const b = this._seat(front);
    if (a.finishTime > 0 || b.finishTime > 0) return true;
    const lead = (this._distances.get(back) ?? 0) - (this._distances.get(front) ?? 0);
    return lead > PASS_MARGIN || now - (this._passingSince.get(back) ?? now) >= PASS_HOLD_MS;
  }

  private _distance(racer: Seat, now: number): number {
    const pose = racer.pose;
    const moving = this.state.phase === 'racing' && racer.finishTime === 0 && pose.t > 0;
    const ahead = moving ? clamp(now - pose.t, 0, PROJECT_MAX_MS) / 1000 : 0;
    return (racer.lap + racer.progress) * this._route.lapLength + Math.max(0, pose.speed) * ahead;
  }

  private _everyoneFinished(): boolean {
    for (const racer of this.state.racers.values()) {
      if (!racer.spectator && racer.finishTime === 0) return false;
    }
    return true;
  }

  private _closeRace(now: number): void {
    const state = this.state;
    const elapsed = now - state.goAt;
    const lap = this._route.lapLength;
    const total = state.laps * lap;
    let last = 0;

    this._rank(now);
    for (const id of this._order) {
      const racer = this._seat(id);
      if (racer.finishTime > 0) continue;
      const result = this._makeResult(id, racer);
      const distance = Math.min(total, this._distance(racer, now));
      if (distance >= lap * PROJECT_FROM && elapsed > 0) {
        last = Math.max(last, Math.round((elapsed * total) / distance));
        result.time = last;
        result.projected = true;
      }
      state.results.push(result);
      this.callbacks.emitResultAdded(result, state.results.length - 1);
    }

    state.lobbyAt = 0;
    state.phase = 'results';
    this.callbacks.emitState('phase');
  }
}

export async function startSolo(options: StartOptions = {}): Promise<Session> {
  return new Session(options);
}
