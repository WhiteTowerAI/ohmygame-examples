/**
 * The seam between NIGHT RUN's game and its 2D interface.
 */

import type { Container } from 'pixi.js';

import type { TemplateName } from '../track/doc';
import type { LibraryEntry } from '../track/library';
import type { SvgTextures } from './art/svgTexture';

/** 0 yellow, 1 green, 2 purple, 3 red */
export type CarColor = 0 | 1 | 2 | 3;
export type Role = 'solo' | 'spectator';

export interface ResultRow {
  id: string;
  place: number;
  name: string;
  car: CarColor;
  isBot: boolean;
  isYou: boolean;
  /** Race time in ms; 0 = did not finish */
  time: number;
  /** ms behind the winner; 0 for the winner and DNFs */
  gap: number;
  bestLap: number;
  projected?: boolean;
}

/** One track as the library, the title chip and the share landing show it. */
export interface TrackCard {
  id: string;
  code: string | null;
  name: string;
  author: string;
  from: string;
  builtIn: boolean;
  ready: boolean;
  lengthM: number;
  lapSeconds: number;
  feel: 'Flowing' | 'Twisty' | 'Wild';
  feelLevel: 1 | 2 | 3;
  corners: number;
  best: number;
  outline: Float32Array;
  rot: 0 | 1 | 2 | 3;
  selected: boolean;
}

export type NewTrack = TemplateName | 'shuffle';

export type Screen =
  | { id: 'title'; name: string; sound: boolean; track: TrackCard; hasTracks: boolean; laps: number }
  | { id: 'tracks'; mode: 'library'; cards: readonly TrackCard[]; focus?: string }
  | {
      id: 'editor';
      entry: LibraryEntry;
      history: 'restore' | 'fresh';
      trail: Float32Array | null;
      laps: number;
    }
  | { id: 'trackLink'; card: TrackCard; from: string; saved: boolean }
  | { id: 'select'; name: string; car: CarColor; laps: number }
  | { id: 'leaderboard'; bestRace3Ms: number; bestLapMs: number }
  | { id: 'race'; role: Role; spectating: boolean; laps: number }
  | {
      id: 'results';
      role: Role;
      rows: readonly ResultRow[];
      editable?: boolean;
      trackId?: string;
    }
  | { id: 'pause'; role: Role; sound: boolean; editable?: boolean; trackId?: string };

export type Callout =
  | { kind: 'finalLap' }
  | { kind: 'wrongWay'; on: boolean }
  | { kind: 'positionGained'; by: number }
  | { kind: 'lap'; lap: number; split: number | null }
  | { kind: 'lapRecord'; time: number }
  | { kind: 'ultraBoost' }
  | { kind: 'launchBoost' }
  | { kind: 'backOnTrack' }
  | { kind: 'someoneFinished'; name: string; place: number; closesAt: number }
  | { kind: 'finished'; place: number; time: number; personalBest: boolean };

export type Toast =
  | { kind: 'linkCopied' }
  | { kind: 'notice'; text: string };

export interface HudRacer {
  active: boolean;
  id: string;
  name: string;
  car: CarColor;
  place: number;
  isYou: boolean;
  x: number;
  z: number;
  yaw: number;
  screenX: number;
  screenY: number;
  tagVisible: boolean;
  distance: number;
  gap: number;
  finished: boolean;
}

export interface HudFrame {
  place: number;
  racerCount: number;
  lap: number;
  laps: number;
  raceTime: number;
  lapTime: number;
  bestLap: number;
  speedKmh: number;
  charge: number;
  boosting: boolean;
  impact: number;
  camera: string;
  racers: HudRacer[];
  watching?: string;
}

export interface TrackOutline {
  points: Float32Array;
  finishIndex: number;
  rot?: 0 | 1 | 2 | 3;
}

export interface StickInput {
  readonly active: boolean;
  readonly x: number;
  readonly y: number;
}

export interface UiActions {
  quickRace(): void;
  openLeaderboard(): void;
  setName(name: string): void;
  setSound(on: boolean): void;
  setCar(car: CarColor): void;
  setLaps(laps: number): void;
  rematch(): void;
  endRace(): void;
  pause(): void;
  resume(): void;
  respawn(): void;
  restart(): void;
  leave(): void;
  cycleCamera(): void;
  spectateNext(): void;

  openTracks(mode: 'library'): void;
  closeTracks(): void;
  selectTrack(id: string): void;
  newTrack(start: NewTrack): void;
  editTrack(id: string): void;
  closeEditor(): void;
  saveTrack(entry: LibraryEntry): void;
  deleteTrack(id: string): void;
  duplicateTrack(id: string): void;
  raceTrack(id: string, bots: boolean): void;
  shareTrack?(id: string): Promise<'shared' | 'copied'>;
  importTrack(text: string): string | null;
  saveSharedTrack(): string | null;
  editing?(open: boolean): void;
}

export type NavInput = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back';

export interface GameUI {
  readonly container: Container;
  readonly stick: StickInput;
  readonly ready: Promise<void>;
  readonly touchMode: boolean;
  readonly soundOn?: boolean;
  show(screen: Screen): void;
  callout(callout: Callout): void;
  toast(toast: Toast): void;
  countdown(step: 3 | 2 | 1 | 0): void;
  setTrack(outline: TrackOutline): void;
  updateHud(frame: HudFrame, dt: number): void;
  navigate(input: NavInput): boolean;
  setInputMode(mode: 'touch' | 'keys'): void;
  pad?(held: number, pressed: number): boolean;
  setAudio(context: AudioContext, output: AudioNode): void;
  layout(width: number, height: number, resolution: number): void;
  destroy(): void;
}

export type CreateGameUI = (actions: UiActions) => GameUI;

export type UiCue =
  | 'tick'
  | 'thock'
  | 'confirm'
  | 'back'
  | 'arm'
  | 'error'
  | 'join'
  | 'leave'
  | 'pluck'
  | 'warn'
  | 'lowBeep'
  | 'highBeep'
  | 'launch'
  | 'chargeTick'
  | 'chargeReady'
  | 'ultraBoost'
  | 'bump'
  | 'respawn'
  | 'bell'
  | 'record'
  | 'whooshUp'
  | 'whooshDown'
  | 'clack'
  | 'revBlip'
  | 'neonBuzz'
  | 'copySnap'
  | 'finishStab'
  | 'fanfare';

export interface UiSound {
  play(cue: UiCue, amount?: number): void;
  loop(cue: 'buzzerLoop', on: boolean): void;
}

export interface RaceHudApi {
  readonly container: Container;
  readonly stick: StickInput;
  readonly touchMode: boolean;
  setInputMode(mode: 'touch' | 'keys'): void;
  setVisible(visible: boolean, role: Role, laps: number): void;
  setSpectating(on: boolean, watching: string): void;
  callout(callout: Callout): void;
  toast(toast: Toast): void;
  countdown(step: 3 | 2 | 1 | 0): void;
  setTrack(outline: TrackOutline): void;
  update(frame: HudFrame, dt: number): void;
  layout(width: number, height: number, resolution: number): void;
  destroy(): void;
}

export interface RaceHudOptions {
  textures: SvgTextures;
  sound: UiSound;
  actions: Pick<UiActions, 'pause' | 'cycleCamera' | 'spectateNext' | 'respawn'>;
}
