import {
    init,
    isOhMyGameError,
    OhMyGameClient,
    OhMyGameLeaderboardEntry,
    OhMyGamePlayer,
} from '../ohmygame/client.js';

const CLOUD_PROFILE_KEY = 'profile.v1';
const CLOUD_SAVES_KEY = 'saves.v1';

export const BOARD_CHESS_WINS = 'chess.wins';
export const BOARD_CHESS_PUZZLES = 'chess.puzzles';

export interface CloudProfileSnapshot {
    version: 1;
    updatedAt: number;
    playerStats?: {
        wins: number;
        losses: number;
        draws: number;
        totalGames: number;
        avgAccuracy: number;
        openingWinRates: Record<string, { wins: number; games: number }>;
    };
    trainingStatsRaw?: string | null;
}

export interface CloudSavesSnapshot {
    version: 1;
    updatedAt: number;
    slots: Array<string | null>;
}

type BridgeListener = () => void;

class OhMyGameChessBridge {
    private sdk: OhMyGameClient | null = null;
    private initialized = false;
    private listeners = new Set<BridgeListener>();
    private saveTimer: ReturnType<typeof setTimeout> | null = null;

    async start(): Promise<void> {
        if (this.initialized) return;
        this.initialized = true;

        try {
            const allowLocalhost =
                typeof location !== 'undefined' &&
                ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
            const sdk = await init({ allowLocalhost });
            this.sdk = sdk;

            sdk.auth.onAuthChange(async () => {
                await this.pullAndMergeCloud();
                this.notify();
            });

            await this.pullAndMergeCloud();
        } catch {
            // Standalone / local mode without OhMyGame service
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

    subscribe(listener: BridgeListener): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    private notify() {
        this.listeners.forEach((fn) => fn());
    }

    get authAvailable(): boolean {
        return !!this.sdk?.auth?.available;
    }

    get cloudStorageActive(): boolean {
        return !!this.sdk?.storage?.cloud;
    }

    get leaderboardAvailable(): boolean {
        return !!this.sdk?.leaderboard?.available;
    }

    get player(): OhMyGamePlayer | undefined {
        return this.sdk?.auth?.player;
    }

    async signIn(): Promise<OhMyGamePlayer | undefined> {
        if (!this.sdk?.auth?.available) return undefined;
        try {
            const player = await this.sdk.auth.signIn();
            await this.pullAndMergeCloud();
            this.notify();
            return player;
        } catch (err) {
            if (!isOhMyGameError(err, 'cancelled')) {
                console.warn('[OhMyGameChessBridge] Sign-in skipped:', err);
            }
            return undefined;
        }
    }

    async signOut(): Promise<void> {
        if (!this.sdk?.auth?.available) return;
        await this.sdk.auth.signOut();
        this.notify();
    }

    async pullAndMergeCloud(): Promise<void> {
        if (!this.sdk?.storage) return;

        try {
            const [remoteProfile, remoteSaves] = await Promise.all([
                this.sdk.storage.get<CloudProfileSnapshot>(CLOUD_PROFILE_KEY),
                this.sdk.storage.get<CloudSavesSnapshot>(CLOUD_SAVES_KEY),
            ]);

            if (remoteProfile?.playerStats) {
                const localRaw = localStorage.getItem('chess_player_stats');
                const localStats = localRaw ? JSON.parse(localRaw) : null;
                if (!localStats || (remoteProfile.playerStats.totalGames || 0) > (localStats.totalGames || 0)) {
                    localStorage.setItem('chess_player_stats', JSON.stringify(remoteProfile.playerStats));
                }
            }

            if (remoteProfile?.trainingStatsRaw) {
                const localTraining = localStorage.getItem('chess_training_stats');
                if (!localTraining) {
                    localStorage.setItem('chess_training_stats', remoteProfile.trainingStatsRaw);
                } else {
                    try {
                        const localParsed = JSON.parse(localTraining);
                        const remoteParsed = JSON.parse(remoteProfile.trainingStatsRaw);
                        if ((remoteParsed?.puzzles?.solved?.length || 0) > (localParsed?.puzzles?.solved?.length || 0)) {
                            localStorage.setItem('chess_training_stats', remoteProfile.trainingStatsRaw);
                        }
                    } catch {
                        // keep local copy
                    }
                }
            }

            if (remoteSaves?.slots && Array.isArray(remoteSaves.slots)) {
                for (let i = 0; i < 5; i++) {
                    const remoteSlot = remoteSaves.slots[i];
                    const localSlot = localStorage.getItem(`chess_save_slot_${i}`);
                    if (remoteSlot && !localSlot) {
                        localStorage.setItem(`chess_save_slot_${i}`, remoteSlot);
                    } else if (remoteSlot && localSlot) {
                        try {
                            const rObj = JSON.parse(remoteSlot);
                            const lObj = JSON.parse(localSlot);
                            if ((rObj.savedAt || 0) > (lObj.savedAt || 0)) {
                                localStorage.setItem(`chess_save_slot_${i}`, remoteSlot);
                            }
                        } catch {
                            // keep local slot
                        }
                    }
                }
            }
        } catch {
            // ignore offline read errors
        }
    }

    scheduleCloudSync(): void {
        if (!this.sdk?.storage) return;
        if (this.saveTimer) clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(() => {
            this.saveTimer = null;
            void this.pushLocalToCloud();
        }, 800);
    }

    flushPendingSaves(): void {
        if (this.saveTimer) {
            clearTimeout(this.saveTimer);
            this.saveTimer = null;
            void this.pushLocalToCloud();
        }
    }

    private async pushLocalToCloud(): Promise<void> {
        if (!this.sdk?.storage) return;

        try {
            const statsRaw = localStorage.getItem('chess_player_stats');
            const trainingRaw = localStorage.getItem('chess_training_stats');
            const profilePayload: CloudProfileSnapshot = {
                version: 1,
                updatedAt: Date.now(),
                playerStats: statsRaw ? JSON.parse(statsRaw) : undefined,
                trainingStatsRaw: trainingRaw,
            };

            const slots: Array<string | null> = [];
            for (let i = 0; i < 5; i++) {
                slots.push(localStorage.getItem(`chess_save_slot_${i}`));
            }
            const savesPayload: CloudSavesSnapshot = {
                version: 1,
                updatedAt: Date.now(),
                slots,
            };

            await Promise.all([
                this.sdk.storage.set(CLOUD_PROFILE_KEY, profilePayload),
                this.sdk.storage.set(CLOUD_SAVES_KEY, savesPayload),
            ]);
        } catch {
            // queued by SDK or retried on next save
        }
    }

    async submitWinCount(totalWins: number): Promise<void> {
        this.scheduleCloudSync();
        if (!this.sdk?.leaderboard?.available || totalWins <= 0) return;
        try {
            await this.sdk.leaderboard.submit(BOARD_CHESS_WINS, totalWins, { order: 'desc' });
        } catch {
            // rate-limited or offline
        }
    }

    async submitPuzzlesSolved(solvedCount: number): Promise<void> {
        this.scheduleCloudSync();
        if (!this.sdk?.leaderboard?.available || solvedCount <= 0) return;
        try {
            await this.sdk.leaderboard.submit(BOARD_CHESS_PUZZLES, solvedCount, { order: 'desc' });
        } catch {
            // rate-limited or offline
        }
    }

    async getTopLeaderboard(board: string, limit = 5): Promise<OhMyGameLeaderboardEntry[]> {
        if (!this.sdk?.leaderboard?.available) return [];
        try {
            return await this.sdk.leaderboard.top(board, { limit });
        } catch {
            return [];
        }
    }
}

export const ohmygameBridge = new OhMyGameChessBridge();
