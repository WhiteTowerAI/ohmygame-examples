export interface OhMyGamePlayer {
    id: string;
    name: string;
}

export interface OhMyGameAuth {
    readonly available: boolean;
    readonly player: OhMyGamePlayer | undefined;
    signIn(): Promise<OhMyGamePlayer | undefined>;
    signOut(): Promise<void>;
    getToken(): Promise<string | undefined>;
    onAuthChange(listener: (player: OhMyGamePlayer | undefined) => void): () => void;
}

export interface OhMyGameStorage {
    readonly cloud: boolean;
    get<T = unknown>(key: string): Promise<T | undefined>;
    set(key: string, value: unknown): Promise<void>;
    remove(key: string): Promise<void>;
    keys(): Promise<string[]>;
    sync(): Promise<void>;
}

export interface OhMyGameLeaderboardEntry {
    playerId: string;
    name: string;
    score: number;
    rank: number;
    at?: number;
}

export interface OhMyGameLeaderboardSubmitResult {
    score: number;
    rank: number;
    public: boolean;
    improved: boolean;
    at: number;
}

export interface OhMyGameLeaderboard {
    readonly available: boolean;
    submit(board: string, score: number, options?: { order?: 'asc' | 'desc' }): Promise<OhMyGameLeaderboardSubmitResult>;
    top(board: string, options?: { limit?: number }): Promise<OhMyGameLeaderboardEntry[]>;
    me(board: string): Promise<{ score: number; rank: number; public: boolean } | undefined>;
}

export interface OhMyGameClient {
    auth: OhMyGameAuth;
    storage: OhMyGameStorage;
    leaderboard: OhMyGameLeaderboard;
}

export function init(options?: { allowLocalhost?: boolean }): Promise<OhMyGameClient>;
export function isOhMyGameError(error: unknown, code?: string): boolean;
