import { useState, useCallback, useEffect } from 'react';
import { Chess, Square, Move } from 'chess.js';
import moveSoundUrl from '../assets/sounds/move.mp3';
import captureSoundUrl from '../assets/sounds/capture.mp3';
import checkmateSoundUrl from '../assets/sounds/checkmate.mp3';
import { openings, normalizeFen } from '../data/openings';
import { ohmygameBridge } from '../services/ohmygameBridge';
import { OhMyGamePlayer } from '../ohmygame/client.js';

export interface PieceState {
    id: string;
    type: string;
    color: 'w' | 'b';
    square: Square;
    isCaptured?: boolean;
}

export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type GameMode = 'ai' | 'local';
export type PieceTheme = 'glass' | 'metal' | 'marble' | 'wood';
export type EnvironmentPreset =
    | 'apartment'
    | 'city'
    | 'dawn'
    | 'forest'
    | 'lobby'
    | 'night'
    | 'park'
    | 'studio'
    | 'sunset'
    | 'warehouse';

export interface PlayerStats {
    wins: number;
    losses: number;
    draws: number;
    totalGames: number;
    avgAccuracy: number;
    openingWinRates: Record<string, { wins: number; games: number }>;
}

interface SavedGame {
    fen: string;
    pgn: string;
    turn: 'w' | 'b';
    isGameOver: boolean;
    winner: string | null;
    difficulty: Difficulty;
    history: string[];
    undoneMoves: string[];
    evaluation: number;
    whiteTime: number;
    blackTime: number;
    playerColor: 'w' | 'b';
    volume: number;
    isMuted: boolean;
    gameMode: GameMode;
    pieceTheme: PieceTheme;
    environment: EnvironmentPreset;
    blindfoldMode: boolean;
    initialTime?: number;
}

const PIECE_VALUES: Record<string, number> = {
    p: 1,
    n: 3,
    b: 3,
    r: 5,
    q: 9,
    k: 0,
};

const detectCoverMode = (): boolean => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).has('cover');
};

const evaluateBoard = (game: Chess): number => {
    let score = 0;
    const board = game.board();
    for (const row of board) {
        for (const piece of row) {
            if (piece) {
                const value = PIECE_VALUES[piece.type] || 0;
                score += piece.color === 'w' ? value : -value;
            }
        }
    }
    return score;
};

const buildPiecesFromBoard = (board: ReturnType<Chess['board']>): PieceState[] => {
    const list: PieceState[] = [];
    let idCounter = 0;
    board.forEach((row) => {
        row.forEach((piece) => {
            if (piece) {
                list.push({
                    id: `${piece.type}-${piece.color}-${idCounter++}`,
                    type: piece.type,
                    color: piece.color,
                    square: piece.square,
                });
            }
        });
    });
    return list;
};

export const useChessGame = (gameModeProp: GameMode = 'ai') => {
    const [isCoverMode] = useState<boolean>(detectCoverMode);

    const [game, setGame] = useState(() => {
        const g = new Chess();
        if (detectCoverMode()) {
            for (const san of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'Nc3', 'd6', 'Bg5']) {
                g.move(san);
            }
        }
        return g;
    });
    const [fen, setFen] = useState(() => game.fen());
    const [turn, setTurn] = useState<'w' | 'b'>(() => game.turn());
    const [isGameOver, setIsGameOver] = useState(false);
    const [winner, setWinner] = useState<string | null>(null);
    const [pieces, setPieces] = useState<PieceState[]>(() => buildPiecesFromBoard(game.board()));
    const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
    const [history, setHistory] = useState<string[]>(() => game.history());
    const [undoneMoves, setUndoneMoves] = useState<string[]>([]);
    const [evaluation, setEvaluation] = useState(() => evaluateBoard(game));
    const [opening, setOpening] = useState<{ name: string; eco: string } | null>(null);

    const [promotionPending, setPromotionPending] = useState<{
        from: Square;
        to: Square;
        color: 'w' | 'b';
    } | null>(null);
    const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
    const [checkSquare, setCheckSquare] = useState<Square | null>(null);
    const [hintMove, setHintMove] = useState<{ from: Square; to: Square } | null>(null);
    const [showHint, setShowHint] = useState(false);
    const [showThreats, setShowThreats] = useState(false);
    const [attackedSquares, setAttackedSquares] = useState<Square[]>([]);
    const [hasSavedGame, setHasSavedGame] = useState(false);

    const [capturedPieces, setCapturedPieces] = useState<{ white: string[]; black: string[] }>({
        white: [],
        black: [],
    });
    const [materialAdvantage, setMaterialAdvantage] = useState(0);

    const [volume, setVolume] = useState(0.85);
    const [isMuted, setIsMuted] = useState(isCoverMode);

    const [initialTime, setInitialTime] = useState(600);
    const [whiteTime, setWhiteTime] = useState(600);
    const [blackTime, setBlackTime] = useState(600);
    const [timerActive, setTimerActive] = useState(false);

    const [gameMode, setGameMode] = useState<GameMode>(gameModeProp);
    const [pieceTheme, setPieceTheme] = useState<PieceTheme>('glass');
    const [environment, setEnvironment] = useState<EnvironmentPreset>('forest');
    const [stats, setStats] = useState<PlayerStats>({
        wins: 0,
        losses: 0,
        draws: 0,
        totalGames: 0,
        avgAccuracy: 0,
        openingWinRates: {},
    });
    const [blindfoldMode, setBlindfoldMode] = useState(false);
    const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
    const [worker, setWorker] = useState<Worker | null>(null);

    // OhMyGame Cloud SDK state
    const [cloudPlayer, setCloudPlayer] = useState<OhMyGamePlayer | undefined>(undefined);
    const [cloudAuthAvailable, setCloudAuthAvailable] = useState(false);
    const [cloudStorageActive, setCloudStorageActive] = useState(false);

    const refreshLocalMirrors = useCallback(() => {
        const hasAnySave = Array.from({ length: 5 }, (_, i) =>
            localStorage.getItem(`chess_save_slot_${i}`)
        ).some((save) => save !== null);
        setHasSavedGame(hasAnySave);

        const savedStats = localStorage.getItem('chess_player_stats');
        if (savedStats) {
            try {
                setStats(JSON.parse(savedStats));
            } catch {
                // ignore malformed stats
            }
        }
    }, []);

    // Initialize OhMyGame SDK bridge
    useEffect(() => {
        refreshLocalMirrors();

        const syncBridgeState = () => {
            setCloudPlayer(ohmygameBridge.player);
            setCloudAuthAvailable(ohmygameBridge.authAvailable);
            setCloudStorageActive(ohmygameBridge.cloudStorageActive);
            refreshLocalMirrors();
        };

        const unsub = ohmygameBridge.subscribe(syncBridgeState);
        void ohmygameBridge.start().then(syncBridgeState);

        return () => {
            unsub();
        };
    }, [refreshLocalMirrors]);

    // Initialize tactical Chess Engine Web Worker
    useEffect(() => {
        if (isCoverMode) return;
        const newWorker = new Worker(
            new URL('../workers/chessEngine.worker.ts', import.meta.url),
            { type: 'module' }
        );
        newWorker.postMessage({ type: 'init' });
        setWorker(newWorker);
        return () => {
            newWorker.postMessage({ type: 'quit' });
            newWorker.terminate();
        };
    }, [isCoverMode]);

    // Expose playtest snapshot helper for OhMyGame automated playtests
    useEffect(() => {
        const g = globalThis as Record<string, any>;
        const existing = g.__OHMYGAME_PLAYTEST__ || {};
        g.__OHMYGAME_PLAYTEST__ = {
            ...existing,
            chessSnapshot: () => ({
                mode: gameMode,
                turn,
                fen,
                moveCount: history.length,
                pieceCount: pieces.length,
                isGameOver,
                winner,
                evaluation,
            }),
            snapshot:
                existing.snapshot ||
                (() => ({
                    mode: gameMode,
                    turn,
                    fen,
                    moveCount: history.length,
                    pieceCount: pieces.length,
                    isGameOver,
                    winner,
                    evaluation,
                })),
        };
    }, [gameMode, turn, fen, history.length, pieces.length, isGameOver, winner, evaluation]);

    const playSound = useCallback(
        (url: string) => {
            if (isMuted || isCoverMode) return;
            const audio = new Audio(url);
            audio.volume = volume;
            audio.play().catch(() => {});
        },
        [isMuted, isCoverMode, volume]
    );

    const toggleMute = useCallback(() => {
        setIsMuted((prev) => !prev);
    }, []);

    // Timer Logic
    useEffect(() => {
        let interval: ReturnType<typeof setInterval>;
        let lastTime = Date.now();

        if (timerActive && !isGameOver && !isCoverMode) {
            interval = setInterval(() => {
                const now = Date.now();
                const delta = (now - lastTime) / 1000;
                lastTime = now;

                if (turn === 'w') {
                    setWhiteTime((prev) => {
                        const newVal = prev - delta;
                        if (newVal <= 0) {
                            setIsGameOver(true);
                            setWinner('Black');
                            setTimerActive(false);
                            return 0;
                        }
                        return newVal;
                    });
                } else {
                    setBlackTime((prev) => {
                        const newVal = prev - delta;
                        if (newVal <= 0) {
                            setIsGameOver(true);
                            setWinner('White');
                            setTimerActive(false);
                            return 0;
                        }
                        return newVal;
                    });
                }
            }, 100);
        }
        return () => clearInterval(interval);
    }, [timerActive, turn, isGameOver, isCoverMode]);

    useEffect(() => {
        if (history.length === 0 && !timerActive) {
            setWhiteTime(initialTime);
            setBlackTime(initialTime);
        }
    }, [initialTime, history.length, timerActive]);

    const syncPiecesWithBoard = (currentBoard: ReturnType<Chess['board']>) => {
        setPieces(buildPiecesFromBoard(currentBoard));
    };

    const updatePieces = (move: Move) => {
        setPieces((prevPieces) => {
            const newPieces = [...prevPieces];

            if (move.captured) {
                let capturedSquare = move.to;
                if (move.flags.includes('e')) {
                    const file = move.to[0];
                    const rank = move.from[1];
                    capturedSquare = (file + rank) as Square;
                }

                const capturedIndex = newPieces.findIndex(
                    (p) => p.square === capturedSquare && !p.isCaptured
                );
                if (capturedIndex !== -1) {
                    const capturedId = newPieces[capturedIndex].id;
                    newPieces[capturedIndex] = { ...newPieces[capturedIndex], isCaptured: true };
                    setTimeout(() => {
                        setPieces((current) => current.filter((p) => p.id !== capturedId));
                    }, 500);
                }
            }

            const pieceIndex = newPieces.findIndex((p) => p.square === move.from && !p.isCaptured);
            if (pieceIndex !== -1) {
                newPieces[pieceIndex] = {
                    ...newPieces[pieceIndex],
                    square: move.to,
                    type: move.promotion ? move.promotion : newPieces[pieceIndex].type,
                };
            }

            if (move.flags.includes('k') || move.flags.includes('q')) {
                let rookFrom: Square | null = null;
                let rookTo: Square | null = null;

                if (move.color === 'w') {
                    if (move.flags.includes('k')) {
                        rookFrom = 'h1';
                        rookTo = 'f1';
                    }
                    if (move.flags.includes('q')) {
                        rookFrom = 'a1';
                        rookTo = 'd1';
                    }
                } else {
                    if (move.flags.includes('k')) {
                        rookFrom = 'h8';
                        rookTo = 'f8';
                    }
                    if (move.flags.includes('q')) {
                        rookFrom = 'a8';
                        rookTo = 'd8';
                    }
                }

                if (rookFrom && rookTo) {
                    const rookIndex = newPieces.findIndex(
                        (p) => p.square === rookFrom && !p.isCaptured
                    );
                    if (rookIndex !== -1) {
                        newPieces[rookIndex] = {
                            ...newPieces[rookIndex],
                            square: rookTo,
                        };
                    }
                }
            }

            return newPieces;
        });
    };

    const handleMoveSound = useCallback(
        (move: Move, newGame: Chess) => {
            if (newGame.isCheckmate()) {
                playSound(checkmateSoundUrl);
            } else if (move.captured) {
                playSound(captureSoundUrl);
            } else {
                playSound(moveSoundUrl);
            }
        },
        [playSound]
    );

    const makeMove = useCallback(
        (
            from: Square,
            to: Square,
            promotion: string = 'q',
            isExternalOrConfirmed = false
        ) => {
            try {
                const gameCopy = new Chess();
                const currentPgn = game.pgn();
                if (currentPgn) {
                    gameCopy.loadPgn(currentPgn);
                } else {
                    gameCopy.load(game.fen());
                }

                const piece = gameCopy.get(from);
                if (
                    !isExternalOrConfirmed &&
                    piece?.type === 'p' &&
                    ((piece.color === 'w' && to[1] === '8') ||
                        (piece.color === 'b' && to[1] === '1'))
                ) {
                    const legalCheck = new Chess(gameCopy.fen());
                    const valid = legalCheck.move({ from, to, promotion: 'q' });
                    if (valid) {
                        setPromotionPending({ from, to, color: piece.color });
                    }
                    return false;
                }

                const move = gameCopy.move({ from, to, promotion });

                if (move) {
                    updatePieces(move);
                    setGame(gameCopy);
                    setFen(gameCopy.fen());
                    setTurn(gameCopy.turn());
                    setHistory(gameCopy.history());
                    setUndoneMoves([]);
                    setEvaluation(evaluateBoard(gameCopy));

                    const verboseHist = gameCopy.history({ verbose: true });
                    const capturedW: string[] = [];
                    const capturedB: string[] = [];
                    let scoreW = 0;
                    let scoreB = 0;

                    verboseHist.forEach((m) => {
                        if (m.captured) {
                            if (m.color === 'w') {
                                capturedW.push(m.captured);
                                scoreW += PIECE_VALUES[m.captured];
                            } else {
                                capturedB.push(m.captured);
                                scoreB += PIECE_VALUES[m.captured];
                            }
                        }
                    });

                    setCapturedPieces({ white: capturedW, black: capturedB });
                    setMaterialAdvantage(scoreW - scoreB);
                    setTimerActive(true);

                    setLastMove({ from, to });
                    setCheckSquare(
                        gameCopy.inCheck()
                            ? (gameCopy
                                  .board()
                                  .flat()
                                  .find((p) => p?.type === 'k' && p.color === gameCopy.turn())
                                  ?.square as Square)
                            : null
                    );

                    handleMoveSound(move, gameCopy);

                    if (gameCopy.isGameOver()) {
                        setIsGameOver(true);
                        setTimerActive(false);
                        let result: 'win' | 'loss' | 'draw' = 'draw';
                        if (gameCopy.isCheckmate()) {
                            const playerWon = gameCopy.turn() !== playerColor;
                            setWinner(gameCopy.turn() === 'w' ? 'Black' : 'White');
                            result = playerWon ? 'win' : 'loss';
                        } else {
                            setWinner('Draw');
                            result = 'draw';
                        }

                        setStats((prev) => {
                            const openingName = opening?.name || 'Standard Game';
                            const currentOpeningStats = prev.openingWinRates[openingName] || {
                                wins: 0,
                                games: 0,
                            };

                            const newStats: PlayerStats = {
                                ...prev,
                                wins: result === 'win' ? prev.wins + 1 : prev.wins,
                                losses: result === 'loss' ? prev.losses + 1 : prev.losses,
                                draws: result === 'draw' ? prev.draws + 1 : prev.draws,
                                totalGames: prev.totalGames + 1,
                                avgAccuracy: prev.avgAccuracy,
                                openingWinRates: {
                                    ...prev.openingWinRates,
                                    [openingName]: {
                                        wins:
                                            result === 'win'
                                                ? currentOpeningStats.wins + 1
                                                : currentOpeningStats.wins,
                                        games: currentOpeningStats.games + 1,
                                    },
                                },
                            };
                            localStorage.setItem('chess_player_stats', JSON.stringify(newStats));
                            if (result === 'win') {
                                void ohmygameBridge.submitWinCount(newStats.wins);
                            } else {
                                ohmygameBridge.scheduleCloudSync();
                            }
                            return newStats;
                        });
                    }

                    return true;
                }
            } catch {
                return false;
            }
            return false;
        },
        [game, playerColor, opening, handleMoveSound]
    );

    const handleWorkerMessage = useCallback(
        (e: MessageEvent) => {
            const { type, move, data } = e.data || {};

            if (type === 'evaluation' && data) {
                if (data.type === 'cp') {
                    let evalScore = data.value / 100;
                    if (game.turn() === 'b') {
                        evalScore = -evalScore;
                    }
                    setEvaluation(evalScore);
                } else if (data.type === 'mate') {
                    let evalScore = data.value > 0 ? 100 : -100;
                    if (game.turn() === 'b') {
                        evalScore = -evalScore;
                    }
                    setEvaluation(evalScore);
                }
                return;
            }

            if (type === 'bestmove' && move) {
                const from = move.substring(0, 2) as Square;
                const to = move.substring(2, 4) as Square;
                const promotion = move.length === 5 ? move[4] : undefined;

                if (game.turn() === playerColor || gameMode === 'local') {
                    if (showHint) {
                        setHintMove({ from, to });
                    }
                } else if (gameMode === 'ai') {
                    makeMove(from, to, promotion || 'q', true);
                }
            }
        },
        [game, makeMove, playerColor, gameMode, showHint]
    );

    useEffect(() => {
        if (worker) {
            worker.onmessage = handleWorkerMessage;
        }
    }, [worker, handleWorkerMessage]);

    // Calculate attacked squares when showThreats is active
    useEffect(() => {
        if (!showThreats) {
            setAttackedSquares([]);
            return;
        }

        const squares: Square[] = [];
        const opponentColor = game.turn() === 'w' ? 'b' : 'w';
        const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
        for (let rank = 1; rank <= 8; rank++) {
            for (const file of files) {
                const sq = `${file}${rank}` as Square;
                try {
                    if (game.isAttacked(sq, opponentColor)) {
                        squares.push(sq);
                    }
                } catch {
                    // ignore
                }
            }
        }
        setAttackedSquares(squares);
    }, [game, showThreats, fen]);

    // Opening detection
    useEffect(() => {
        const currentFen = normalizeFen(fen);
        const detectedOpening = openings[currentFen];

        if (detectedOpening) {
            setOpening(detectedOpening);
        } else if (game.history().length === 0) {
            setOpening(null);
        }
    }, [fen, game]);

    const requestHint = useCallback(() => {
        setShowHint((prev) => !prev);
    }, []);

    useEffect(() => {
        if (isCoverMode) return;
        if (showHint && !isGameOver && worker) {
            const moves = game
                .history({ verbose: true })
                .map((m) => m.from + m.to + (m.promotion || ''))
                .join(' ');

            worker.postMessage({
                type: 'position',
                data: moves ? `startpos moves ${moves}` : `fen ${game.fen()}`,
            });
            worker.postMessage({ type: 'go', data: 'depth 15' });
        } else {
            setHintMove(null);
        }
    }, [showHint, game, isGameOver, worker, isCoverMode]);

    const onPromotionSelect = useCallback(
        (pieceType: string) => {
            if (promotionPending) {
                const { from, to } = promotionPending;
                setPromotionPending(null);
                makeMove(from, to, pieceType, true);
            }
        },
        [promotionPending, makeMove]
    );

    const undoMove = useCallback(() => {
        const gameCopy = new Chess();
        const currentPgn = game.pgn();
        if (!currentPgn) return;
        gameCopy.loadPgn(currentPgn);
        const move1 = gameCopy.undo();
        let move2: Move | null = null;

        if (move1) {
            if (gameMode === 'ai' && move1.color !== playerColor) {
                move2 = gameCopy.undo();
            }

            setGame(gameCopy);
            setFen(gameCopy.fen());
            setTurn(gameCopy.turn());
            setHistory(gameCopy.history());

            setUndoneMoves((prev) => {
                const next = [...prev];
                if (move1) next.unshift(move1.san);
                if (move2) next.unshift(move2.san);
                return next;
            });

            setEvaluation(evaluateBoard(gameCopy));
            syncPiecesWithBoard(gameCopy.board());

            const verboseHist = gameCopy.history({ verbose: true });
            const capturedW: string[] = [];
            const capturedB: string[] = [];
            let scoreW = 0;
            let scoreB = 0;

            verboseHist.forEach((m) => {
                if (m.captured) {
                    if (m.color === 'w') {
                        capturedW.push(m.captured);
                        scoreW += PIECE_VALUES[m.captured];
                    } else {
                        capturedB.push(m.captured);
                        scoreB += PIECE_VALUES[m.captured];
                    }
                }
            });
            setCapturedPieces({ white: capturedW, black: capturedB });
            setMaterialAdvantage(scoreW - scoreB);

            if (verboseHist.length > 0) {
                const lastHistMove = verboseHist[verboseHist.length - 1];
                setLastMove({ from: lastHistMove.from, to: lastHistMove.to });
            } else {
                setLastMove(null);
            }
            setCheckSquare(
                gameCopy.inCheck()
                    ? (gameCopy
                          .board()
                          .flat()
                          .find((p) => p?.type === 'k' && p.color === gameCopy.turn())
                          ?.square as Square)
                    : null
            );

            if (isGameOver) {
                setIsGameOver(false);
                setWinner(null);
                setTimerActive(true);
            }
        }
    }, [game, isGameOver, playerColor, gameMode]);

    const redoMove = useCallback(() => {
        if (undoneMoves.length === 0) return;

        const moveSan = undoneMoves[0];
        const gameCopy = new Chess();
        const currentPgn = game.pgn();
        if (currentPgn) gameCopy.loadPgn(currentPgn);
        const move = gameCopy.move(moveSan);

        if (move) {
            if (gameMode === 'ai' && move.color === playerColor && undoneMoves.length > 1) {
                const nextMoveSan = undoneMoves[1];
                const move2 = gameCopy.move(nextMoveSan);
                if (move2) {
                    setUndoneMoves((prev) => prev.slice(2));
                } else {
                    setUndoneMoves((prev) => prev.slice(1));
                }
            } else {
                setUndoneMoves((prev) => prev.slice(1));
            }

            setGame(gameCopy);
            setFen(gameCopy.fen());
            setTurn(gameCopy.turn());
            setHistory(gameCopy.history());
            setEvaluation(evaluateBoard(gameCopy));
            syncPiecesWithBoard(gameCopy.board());
            handleMoveSound(move, gameCopy);

            const verboseHist = gameCopy.history({ verbose: true });
            const capturedW: string[] = [];
            const capturedB: string[] = [];
            let scoreW = 0;
            let scoreB = 0;

            verboseHist.forEach((m) => {
                if (m.captured) {
                    if (m.color === 'w') {
                        capturedW.push(m.captured);
                        scoreW += PIECE_VALUES[m.captured];
                    } else {
                        capturedB.push(m.captured);
                        scoreB += PIECE_VALUES[m.captured];
                    }
                }
            });
            setCapturedPieces({ white: capturedW, black: capturedB });
            setMaterialAdvantage(scoreW - scoreB);
        }
    }, [game, undoneMoves, playerColor, gameMode, handleMoveSound]);

    const makeAIMove = useCallback(() => {
        if (isCoverMode || game.turn() === playerColor || isGameOver || !worker || gameMode !== 'ai') {
            return;
        }

        const moves = game
            .history({ verbose: true })
            .map((m) => m.from + m.to + (m.promotion || ''))
            .join(' ');

        worker.postMessage({
            type: 'position',
            data: moves ? `startpos moves ${moves}` : `fen ${game.fen()}`,
        });

        let depth = 8;
        let movetime = 1000;
        switch (difficulty) {
            case 'Easy':
                depth = 2;
                movetime = 400;
                break;
            case 'Medium':
                depth = 8;
                movetime = 1000;
                break;
            case 'Hard':
                depth = 15;
                movetime = 2000;
                break;
        }

        worker.postMessage({ type: 'go', data: `depth ${depth} movetime ${movetime}` });
    }, [game, playerColor, isGameOver, worker, difficulty, gameMode, isCoverMode]);

    useEffect(() => {
        if (isCoverMode) return;
        const isAITurn = !isGameOver && game.turn() !== playerColor && gameMode === 'ai';
        const canAIMove =
            game.history().length > 0 || (playerColor === 'b' && game.history().length === 0);

        if (isAITurn && canAIMove) {
            const delay = game.history().length === 0 ? 120 : 380;
            const timer = setTimeout(() => {
                makeAIMove();
            }, delay);
            return () => clearTimeout(timer);
        }
    }, [game, isGameOver, playerColor, makeAIMove, gameMode, isCoverMode]);

    const resetGame = useCallback(() => {
        const newGame = new Chess();
        setGame(newGame);
        setFen(newGame.fen());
        setTurn(newGame.turn());
        setIsGameOver(false);
        setWinner(null);
        setHistory([]);
        setUndoneMoves([]);
        setEvaluation(0);
        setLastMove(null);
        setCheckSquare(null);
        setHintMove(null);
        setPromotionPending(null);
        setWhiteTime(initialTime);
        setBlackTime(initialTime);
        setTimerActive(false);
        setCapturedPieces({ white: [], black: [] });
        setMaterialAdvantage(0);
        setPieces(buildPiecesFromBoard(newGame.board()));
    }, [initialTime]);

    const getPossibleMoves = useCallback(
        (square: Square) => {
            return game.moves({ square, verbose: true }).map((move) => move.to);
        },
        [game]
    );

    const saveGame = useCallback(
        (slotIndex: number = 0) => {
            const gameState: SavedGame = {
                fen: game.fen(),
                pgn: game.pgn(),
                turn: game.turn(),
                isGameOver,
                winner,
                difficulty,
                history,
                undoneMoves,
                evaluation,
                whiteTime,
                blackTime,
                playerColor,
                volume,
                isMuted,
                gameMode,
                pieceTheme,
                environment,
                blindfoldMode,
                initialTime,
            };

            const savedGame = {
                ...gameState,
                savedAt: Date.now(),
                moveCount: history.length,
            };

            localStorage.setItem(`chess_save_slot_${slotIndex}`, JSON.stringify(savedGame));
            refreshLocalMirrors();
            ohmygameBridge.scheduleCloudSync();
            return true;
        },
        [
            game,
            isGameOver,
            winner,
            difficulty,
            history,
            undoneMoves,
            evaluation,
            whiteTime,
            blackTime,
            playerColor,
            volume,
            isMuted,
            gameMode,
            pieceTheme,
            environment,
            blindfoldMode,
            initialTime,
            refreshLocalMirrors,
        ]
    );

    const loadGame = useCallback((slotIndex: number = 0) => {
        const savedData = localStorage.getItem(`chess_save_slot_${slotIndex}`);
        if (!savedData) return false;

        try {
            const state = JSON.parse(savedData) as SavedGame & { gameMode?: string };
            const loadedGame = new Chess();
            if (state.pgn) {
                loadedGame.loadPgn(state.pgn);
            } else {
                loadedGame.load(state.fen);
            }

            setGame(loadedGame);
            setFen(loadedGame.fen());
            setTurn(loadedGame.turn());
            setIsGameOver(state.isGameOver);
            setWinner(state.winner);
            setDifficulty(state.difficulty);
            setHistory(state.history);
            setUndoneMoves(state.undoneMoves);
            setEvaluation(state.evaluation);
            setWhiteTime(state.whiteTime);
            setBlackTime(state.blackTime);
            setPlayerColor(state.playerColor);
            setVolume(state.volume);
            setIsMuted(state.isMuted);
            setGameMode(state.gameMode === 'local' ? 'local' : 'ai');
            setPieceTheme(state.pieceTheme || 'glass');
            setEnvironment(state.environment || 'forest');
            setBlindfoldMode(state.blindfoldMode || false);
            if (state.initialTime) setInitialTime(state.initialTime);

            syncPiecesWithBoard(loadedGame.board());
            setTimerActive(!state.isGameOver);

            setLastMove(null);
            setCheckSquare(null);
            setHintMove(null);
            setPromotionPending(null);

            return true;
        } catch (e) {
            console.error('Failed to load game', e);
            return false;
        }
    }, []);

    const deleteSave = useCallback(
        (slotIndex: number) => {
            localStorage.removeItem(`chess_save_slot_${slotIndex}`);
            refreshLocalMirrors();
            ohmygameBridge.scheduleCloudSync();
        },
        [refreshLocalMirrors]
    );

    const navigateToMove = useCallback(
        (moveIndex: number) => {
            const gameCopy = new Chess();
            const moves = game.history({ verbose: true });

            for (let i = 0; i <= moveIndex && i < moves.length; i++) {
                gameCopy.move(moves[i].san);
            }

            setFen(gameCopy.fen());
            syncPiecesWithBoard(gameCopy.board());

            if (moveIndex >= 0 && moveIndex < moves.length) {
                const move = moves[moveIndex];
                setLastMove({ from: move.from, to: move.to });
            } else {
                setLastMove(null);
            }

            setCheckSquare(
                gameCopy.inCheck()
                    ? (gameCopy
                          .board()
                          .flat()
                          .find((p) => p?.type === 'k' && p.color === gameCopy.turn())
                          ?.square as Square)
                    : null
            );
        },
        [game]
    );

    const importPGN = useCallback((pgn: string) => {
        try {
            const newGame = new Chess();
            newGame.loadPgn(pgn);

            setGame(newGame);
            setFen(newGame.fen());
            setTurn(newGame.turn());
            setHistory(newGame.history());
            setUndoneMoves([]);
            setEvaluation(evaluateBoard(newGame));

            const verboseHist = newGame.history({ verbose: true });
            const capturedW: string[] = [];
            const capturedB: string[] = [];
            let scoreW = 0;
            let scoreB = 0;

            verboseHist.forEach((m) => {
                if (m.captured) {
                    if (m.color === 'w') {
                        capturedW.push(m.captured);
                        scoreW += PIECE_VALUES[m.captured];
                    } else {
                        capturedB.push(m.captured);
                        scoreB += PIECE_VALUES[m.captured];
                    }
                }
            });
            setCapturedPieces({ white: capturedW, black: capturedB });
            setMaterialAdvantage(scoreW - scoreB);

            setIsGameOver(newGame.isGameOver());
            if (newGame.isGameOver()) {
                setTimerActive(false);
                if (newGame.isCheckmate()) {
                    setWinner(newGame.turn() === 'w' ? 'Black' : 'White');
                } else {
                    setWinner('Draw');
                }
            } else {
                setWinner(null);
                setTimerActive(false);
            }

            syncPiecesWithBoard(newGame.board());

            setLastMove(null);
            setCheckSquare(
                newGame.inCheck()
                    ? (newGame
                          .board()
                          .flat()
                          .find((p) => p?.type === 'k' && p.color === newGame.turn())
                          ?.square as Square)
                    : null
            );
            setHintMove(null);
            setPromotionPending(null);

            return true;
        } catch (e) {
            console.error('Failed to import PGN', e);
            return false;
        }
    }, []);

    return {
        game,
        fen,
        turn,
        isGameOver,
        winner,
        pieces,
        difficulty,
        history,
        evaluation,
        whiteTime,
        blackTime,
        promotionPending,
        lastMove,
        checkSquare,
        setDifficulty,
        makeMove,
        onPromotionSelect,
        undoMove,
        redoMove,
        resetGame,
        getPossibleMoves,
        playerColor,
        setPlayerColor,
        gameMode,
        setGameMode,
        hintMove,
        showHint,
        showThreats,
        setShowThreats,
        attackedSquares,
        requestHint,
        capturedPieces,
        materialAdvantage,
        volume,
        setVolume,
        isMuted,
        toggleMute,
        saveGame,
        loadGame,
        deleteSave,
        hasSavedGame,
        navigateToMove,
        importPGN,
        initialTime,
        setInitialTime,
        opening,
        pieceTheme,
        setPieceTheme,
        environment,
        setEnvironment,
        stats,
        blindfoldMode,
        setBlindfoldMode,
        isCoverMode,
        cloudPlayer,
        cloudAuthAvailable,
        cloudStorageActive,
        signInCloud: () => ohmygameBridge.signIn(),
        signOutCloud: () => ohmygameBridge.signOut(),
    };
};
