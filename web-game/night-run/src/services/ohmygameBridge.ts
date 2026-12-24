import { getLang, setLang } from '../i18n';
import type { Lang } from '../i18n';
import {
  init,
  isOhMyGameError,
  type OhMyGameClient,
  type OhMyGameLeaderboardEntry,
  type OhMyGamePlayer,
} from '../ohmygame/client.js';

const CLOUD_PROFILE_KEY = 'profile.v1';
const CLOUD_TRACKS_KEY = 'tracks.v1';

const ENTRY_PREFIX = 'nightrun:lib:';
const BEST_PREFIX = 'nightrun:best:';
const BEST_LAP_KEY = 'nightrun:bestLap:base';

export const BOARD_BASE_3LAPS = 'nightrun.base_3laps_ms';
export const BOARD_BASE_LAP = 'nightrun.base_lap_ms';

export interface CloudProfileSnapshot {
  version: 1;
  updatedAt: number;
  name?: string;
  car?: number;
  laps?: number;
  lang?: Lang;
  selectedTrack?: string;
  bests?: Record<string, number>;
  bestSingleLapMs?: number;
}

export interface CloudTracksSnapshot {
  version: 1;
  updatedAt: number;
  entries: Record<string, string>;
}

type BridgeListener = () => void;

class OhMyGameNightRunBridge {
  private sdk: OhMyGameClient | null = null;
  private initialized = false;
  private readonly listeners = new Set<BridgeListener>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  public async start(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    try {
      const allowLocalhost =
        typeof location !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
      const sdk = await init({ allowLocalhost });
      this.sdk = sdk;

      sdk.auth.onAuthChange(async () => {
        await this.pullAndMergeCloud();
        this.notify();
      });

      await this.pullAndMergeCloud();
    } catch {
      // Standalone mode without OhMyGame host
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          this.flushPendingSaves();
        }
      });
    }

    this.notify();
  }

  public subscribe(listener: BridgeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public get authAvailable(): boolean {
    return !!this.sdk?.auth?.available;
  }

  public get cloudStorageActive(): boolean {
    return !!this.sdk?.storage?.cloud;
  }

  public get leaderboardAvailable(): boolean {
    return !!this.sdk?.leaderboard?.available;
  }

  public get player(): OhMyGamePlayer | undefined {
    return this.sdk?.auth?.player;
  }

  public async signIn(): Promise<OhMyGamePlayer | undefined> {
    if (!this.sdk?.auth?.available) return undefined;
    try {
      const player = await this.sdk.auth.signIn();
      await this.pullAndMergeCloud();
      this.notify();
      return player;
    } catch (err) {
      if (!isOhMyGameError(err, 'cancelled')) {
        console.warn('[OhMyGameNightRunBridge] Sign-in skipped:', err);
      }
      return undefined;
    }
  }

  public async signOut(): Promise<void> {
    if (!this.sdk?.auth?.available) return;
    await this.sdk.auth.signOut();
    this.notify();
  }

  public getBestBaseSingleLap(): number {
    try {
      const v = Number(localStorage.getItem(BEST_LAP_KEY) ?? 0);
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch {
      return 0;
    }
  }

  public recordBaseSingleLap(lapMs: number): boolean {
    if (!(lapMs > 0)) return false;
    const prev = this.getBestBaseSingleLap();
    const improved = prev === 0 || lapMs < prev;
    if (improved) {
      try {
        localStorage.setItem(BEST_LAP_KEY, String(Math.round(lapMs)));
      } catch {
        // ignore blocked storage
      }
      this.scheduleCloudSync();
    }
    if (this.sdk?.leaderboard?.available) {
      void this.sdk.leaderboard.submit(BOARD_BASE_LAP, Math.round(lapMs), { order: 'asc' }).catch(() => undefined);
    }
    return improved;
  }

  public submitBaseRaceTime(laps: number, timeMs: number): void {
    this.scheduleCloudSync();
    if (laps !== 3 || !(timeMs > 0) || !this.sdk?.leaderboard?.available) return;
    void this.sdk.leaderboard.submit(BOARD_BASE_3LAPS, Math.round(timeMs), { order: 'asc' }).catch(() => undefined);
  }

  public async getTopLeaderboard(board: string, limit = 8): Promise<OhMyGameLeaderboardEntry[]> {
    if (!this.sdk?.leaderboard?.available) return [];
    try {
      return await this.sdk.leaderboard.top(board, { limit });
    } catch {
      return [];
    }
  }

  public async getMyRank(board: string): Promise<{ score: number; rank: number } | undefined> {
    if (!this.sdk?.leaderboard?.available) return undefined;
    try {
      const me = await this.sdk.leaderboard.me(board);
      return me ? { score: me.score, rank: me.rank } : undefined;
    } catch {
      return undefined;
    }
  }

  public async pullAndMergeCloud(): Promise<void> {
    if (!this.sdk?.storage) return;

    try {
      const [remoteProfile, remoteTracks] = await Promise.all([
        this.sdk.storage.get<CloudProfileSnapshot>(CLOUD_PROFILE_KEY),
        this.sdk.storage.get<CloudTracksSnapshot>(CLOUD_TRACKS_KEY),
      ]);

      let changed = false;

      if (remoteProfile) {
        if (remoteProfile.name && !localStorage.getItem('nightrun:name')) {
          localStorage.setItem('nightrun:name', remoteProfile.name);
          changed = true;
        }
        if (typeof remoteProfile.car === 'number' && !localStorage.getItem('nightrun:car')) {
          localStorage.setItem('nightrun:car', String(remoteProfile.car & 3));
          changed = true;
        }
        if (typeof remoteProfile.laps === 'number' && !localStorage.getItem('nightrun:laps')) {
          localStorage.setItem('nightrun:laps', String(remoteProfile.laps));
          changed = true;
        }
        if (
          (remoteProfile.lang === 'zh' || remoteProfile.lang === 'en') &&
          !new URLSearchParams(location.search).has('lang') &&
          !localStorage.getItem('nightrun:lang')
        ) {
          setLang(remoteProfile.lang, true);
          changed = true;
        }
        if (remoteProfile.bests) {
          for (const [key, remoteMs] of Object.entries(remoteProfile.bests)) {
            if (!key.startsWith(BEST_PREFIX) || !(remoteMs > 0)) continue;
            const localMs = Number(localStorage.getItem(key) ?? 0);
            if (!(localMs > 0) || remoteMs < localMs) {
              localStorage.setItem(key, String(remoteMs));
              changed = true;
            }
          }
        }
        if (remoteProfile.bestSingleLapMs && remoteProfile.bestSingleLapMs > 0) {
          const localLap = this.getBestBaseSingleLap();
          if (localLap === 0 || remoteProfile.bestSingleLapMs < localLap) {
            localStorage.setItem(BEST_LAP_KEY, String(remoteProfile.bestSingleLapMs));
            changed = true;
          }
        }
      }

      if (remoteTracks?.entries) {
        for (const [key, raw] of Object.entries(remoteTracks.entries)) {
          if (!key.startsWith(ENTRY_PREFIX) || typeof raw !== 'string') continue;
          const localRaw = localStorage.getItem(key);
          if (!localRaw) {
            localStorage.setItem(key, raw);
            changed = true;
          } else {
            try {
              const rObj = JSON.parse(raw) as { updated?: number };
              const lObj = JSON.parse(localRaw) as { updated?: number };
              if ((rObj.updated ?? 0) > (lObj.updated ?? 0)) {
                localStorage.setItem(key, raw);
                changed = true;
              }
            } catch {
              // keep local track entry
            }
          }
        }
      }

      if (remoteProfile?.selectedTrack && !localStorage.getItem('nightrun:track')) {
        localStorage.setItem('nightrun:track', remoteProfile.selectedTrack);
        changed = true;
      }

      if (changed) this.notify();
    } catch {
      // ignore offline read errors
    }
  }

  public scheduleCloudSync(): void {
    if (!this.sdk?.storage) return;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.pushLocalToCloud();
    }, 700);
  }

  public flushPendingSaves(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
      void this.pushLocalToCloud();
    }
  }

  private async pushLocalToCloud(): Promise<void> {
    if (!this.sdk?.storage) return;

    try {
      const bests: Record<string, number> = {};
      const entries: Record<string, string> = {};

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (key.startsWith(BEST_PREFIX)) {
          const val = Number(localStorage.getItem(key) ?? 0);
          if (Number.isFinite(val) && val > 0) bests[key] = val;
        } else if (key.startsWith(ENTRY_PREFIX)) {
          const raw = localStorage.getItem(key);
          if (raw) entries[key] = raw;
        }
      }

      const profilePayload: CloudProfileSnapshot = {
        version: 1,
        updatedAt: Date.now(),
        name: localStorage.getItem('nightrun:name') ?? undefined,
        car: Number(localStorage.getItem('nightrun:car') ?? 0),
        laps: Number(localStorage.getItem('nightrun:laps') ?? 3),
        lang: getLang(),
        selectedTrack: localStorage.getItem('nightrun:track') ?? undefined,
        bests,
        bestSingleLapMs: this.getBestBaseSingleLap() || undefined,
      };

      const tracksPayload: CloudTracksSnapshot = {
        version: 1,
        updatedAt: Date.now(),
        entries,
      };

      await Promise.all([
        this.sdk.storage.set(CLOUD_PROFILE_KEY, profilePayload),
        this.sdk.storage.set(CLOUD_TRACKS_KEY, tracksPayload),
      ]);
    } catch {
      // queued by SDK or retried on next save
    }
  }
}

export const ohmygameBridge = new OhMyGameNightRunBridge();
