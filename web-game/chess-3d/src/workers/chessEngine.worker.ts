/* eslint-disable no-restricted-globals */
/// <reference lib="webworker" />

import { Chess, Move, PieceSymbol, Square } from 'chess.js';

/**
 * Self-contained MIT-licensed Tactical Chess Engine Web Worker.
 *
 * Implements Iterative Deepening Negamax with Alpha-Beta Pruning,
 * Quiescence Search, MVV-LVA + Killer + History move ordering,
 * Transposition Table caching, Opening Book variety, and PeSTO
 * tapered Middlegame/Endgame Piece-Square evaluation.
 *
 * Speaks the exact message protocol expected by `useChessGame.ts`
 * and `GameAnalysis.tsx`:
 *   In:  { type: 'init' | 'position' | 'go' | 'stop' | 'quit', data?: string }
 *   Out: { type: 'ready' }
 *        { type: 'evaluation', data: { type: 'cp' | 'mate', value: number } }
 *        { type: 'bestmove', move: string }
 */

const MATE_SCORE = 29000;
const INF = 32000;

const MG_VALUE: Record<PieceSymbol, number> = {
    p: 82,
    n: 337,
    b: 365,
    r: 477,
    q: 1025,
    k: 0,
};

const EG_VALUE: Record<PieceSymbol, number> = {
    p: 94,
    n: 281,
    b: 297,
    r: 512,
    q: 936,
    k: 0,
};

const PHASE_WEIGHT: Record<PieceSymbol, number> = {
    p: 0,
    n: 1,
    b: 1,
    r: 2,
    q: 4,
    k: 0,
};

// PeSTO Middlegame Piece-Square Tables (White's perspective, index 0 = a8 .. 63 = h1)
const MG_PST: Record<PieceSymbol, number[]> = {
    p: [
          0,   0,   0,   0,   0,   0,   0,   0,
         98, 134,  61,  95,  68, 126,  34, -11,
         -6,   7,  26,  31,  65,  56,  25, -20,
        -14,  13,   6,  21,  23,  12,  17, -23,
        -27,  -2,  -5,  12,  17,   6,  10, -25,
        -26,  -4,  -4, -10,   3,   3,  33, -12,
        -35,  -1, -20, -23, -15,  24,  38, -22,
          0,   0,   0,   0,   0,   0,   0,   0,
    ],
    n: [
        -167, -89, -34, -49,  61, -97, -15, -107,
         -73, -41,  72,  36,  23,  62,   7,  -17,
         -47,  60,  37,  65,  84, 129,  73,   44,
          -9,  17,  19,  53,  37,  69,  18,   22,
         -13,   4,  16,  13,  28,  19,  21,   -8,
         -23,  -9,  12,  10,  19,  17,  25,  -16,
         -29, -53, -12,  -3,  -1,  18, -14,  -19,
        -105, -21, -58, -33, -17, -28, -19,  -23,
    ],
    b: [
        -29,   4, -82, -37, -25, -42,   7,  -8,
        -26,  16, -18, -13,  30,  59,  18, -47,
        -16,  37,  43,  40,  35,  50,  37,  -2,
         -4,   5,  19,  50,  37,  37,   7,  -2,
         -6,  13,  13,  26,  34,  12,  10,   4,
          0,  15,  15,  15,  14,  27,  18,  10,
          4,  15,  16,   0,   7,  21,  33,   1,
        -33,  -3, -14, -21, -13, -12, -39, -21,
    ],
    r: [
         32,  42,  32,  51,  63,   9,  31,  43,
         27,  32,  58,  62,  80,  67,  26,  44,
         -5,  19,  26,  36,  17,  45,  61,  16,
        -24, -11,   7,  26,  24,  35,  -8, -20,
        -36, -26, -12,  -1,   9,  -7,   6, -23,
        -45, -25, -16, -17,   3,   0,  -5, -33,
        -44, -16, -20,  -9,  -1,  11,  -6, -71,
        -19, -13,   1,  17,  16,   7, -37, -26,
    ],
    q: [
        -28,   0,  29,  12,  59,  44,  43,  45,
        -24, -39,  -5,   1, -16,  57,  28,  54,
        -13, -17,   7,   8,  29,  56,  47,  57,
        -27, -27, -16, -16,  -1,  17,  -2,   1,
         -9, -26,  -9, -10,  -2,  -4,   3,  -3,
        -14,   2, -11,  -2,  -5,   2,  14,   5,
        -35,  -8,  11,   2,   8,  15,  -3,   1,
         -1, -18,  -9,  10, -15, -25, -31, -50,
    ],
    k: [
        -65,  23,  16, -15, -56, -34,   2,  13,
         29,  -1, -20,  -7,  -8,  -4, -38, -29,
         -9,  24,   2, -16, -20,   6,  22, -22,
        -17, -20, -12, -27, -30, -25, -14, -36,
        -49,  -1, -27, -39, -46, -44, -33, -51,
        -14, -14, -22, -46, -44, -30, -15, -27,
          1,   7,  -8, -64, -43, -16,   9,   8,
        -15,  36,  12, -54,   8, -28,  24,  14,
    ],
};

const EG_PST: Record<PieceSymbol, number[]> = {
    p: [
          0,   0,   0,   0,   0,   0,   0,   0,
        178, 173, 158, 134, 147, 132, 165, 187,
         94, 100,  85,  67,  56,  53,  82,  84,
         32,  24,  13,   5,  -2,   4,  17,  17,
         13,   9,  -3,  -7,  -7,  -8,   3,  -1,
          4,   7,  -6,   1,   0,  -5,  -1,  -8,
         13,   8,   8,  10,  13,   0,   2,  -7,
          0,   0,   0,   0,   0,   0,   0,   0,
    ],
    n: [
        -58, -38, -13, -28, -31, -27, -63, -99,
        -25,  -8, -25,  -2,  -9, -25, -24, -52,
        -24, -20,  10,   9,  -1,  -9, -19, -41,
        -17,   3,  22,  22,  22,  11,   8, -18,
        -18,  -6,  16,  25,  16,  17,   4, -18,
        -23,  -3,  -1,  15,  10,  -3, -20, -22,
        -42, -20, -10,  -5,  -2, -20, -23, -44,
        -29, -51, -23, -15, -22, -18, -50, -64,
    ],
    b: [
        -14, -21, -11,  -8,  -7,  -9, -17, -24,
         -8,  -4,   7, -12,  -3, -13,  -4, -14,
          2,  -8,   0,  -1,  -2,   6,   0,   4,
         -3,   9,  12,   9,  14,  10,   3,   2,
         -6,   3,  13,  19,   7,  10,  -3,  -9,
        -12,  -3,   8,  10,  13,   3,  -7, -15,
        -14, -18,  -7,  -1,   4,  -9, -15, -27,
        -23,  -9, -23,  -5,  -9, -16,  -5, -17,
    ],
    r: [
         13,  10,  18,  15,  12,  12,   8,   5,
         11,  13,  13,  11,  -3,   3,   8,   3,
          7,   7,   7,   5,   4,  -3,  -5,  -3,
          4,   3,  13,   1,   2,   1,  -1,   2,
          3,   5,   8,   4,  -5,  -6,  -8, -11,
         -4,   0,  -5,  -1,  -7, -12,  -8, -16,
         -6,  -6,   0,   2,  -9,  -9, -11,  -3,
         -9,   2,   3,  -1,  -5, -13,   4, -20,
    ],
    q: [
         -9,  22,  22,  27,  27,  19,  10,  20,
        -17,  20,  32,  41,  58,  25,  30,   0,
        -20,   6,   9,  49,  47,  35,  19,   9,
          3,  22,  24,  45,  57,  40,  57,  36,
        -18,  28,  19,  47,  31,  34,  39,  23,
        -16, -27,  15,   6,   9,  17,  10,   5,
        -22, -23, -30, -16, -16, -23, -36, -32,
        -33, -28, -22, -43,  -5, -32, -20, -41,
    ],
    k: [
        -74, -35, -18, -18, -11,  15,   4, -17,
        -12,  17,  14,  17,  17,  38,  23,  11,
         10,  17,  23,  15,  20,  45,  44,  13,
         -8,  22,  24,  27,  26,  33,  26,   3,
        -18,  -4,  21,  24,  27,  23,   9, -11,
        -19,  -3,  11,  21,  23,  16,   7,  -9,
        -27, -11,   4,  13,  14,   4,  -5, -17,
        -53, -34, -21, -11, -28, -14, -24, -43,
    ],
};

// Compact Opening Book keyed by piece-placement + side-to-move FEN prefix
const OPENING_BOOK: Record<string, string[]> = {
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['e2e4', 'd2d4', 'g1f3', 'c2c4'],
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['e7e5', 'c7c5', 'e7e6', 'c7c6'],
    'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': ['d7d5', 'g8f6', 'e7e6'],
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w': ['g1f3', 'f1c4', 'b1c3'],
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b': ['b8c6', 'g8f6'],
    'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w': ['f1b5', 'f1c4', 'd2d4'],
    'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b': ['f8c5', 'g8f6'],
    'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w': ['g1f3', 'b1c3', 'c2c3'],
    'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b': ['d7d6', 'b8c6', 'e7e6'],
    'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w': ['c2c4', 'g1f3', 'c1f4'],
    'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b': ['e7e6', 'c7c6', 'd5c4'],
    'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w': ['c2c4', 'g1f3', 'c1g5'],
    'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b': ['e7e6', 'g7g6', 'd7d5'],
};

type TTFlag = 0 | 1 | 2; // 0 = exact, 1 = lowerbound, 2 = upperbound

interface TTEntry {
    depth: number;
    score: number;
    flag: TTFlag;
    bestUci: string;
}

const MAX_TT_SIZE = 40000;
const tt = new Map<string, TTEntry>();
const killers: Array<[string, string]> = Array.from({ length: 32 }, () => ['', '']);
const historyHeuristic = new Map<string, number>();

let currentChess = new Chess();
let stopRequested = false;
let deadlineMs = 0;
let nodesVisited = 0;

function moveToUci(m: Move): string {
    return m.from + m.to + (m.promotion || '');
}

/**
 * Static PeSTO tapered evaluation from the side-to-move's perspective (in centipawns).
 */
function evaluateStatic(chess: Chess): number {
    const board = chess.board();
    let mgWhite = 0;
    let mgBlack = 0;
    let egWhite = 0;
    let egBlack = 0;
    let gamePhase = 0;
    let whiteBishops = 0;
    let blackBishops = 0;

    for (let r = 0; r < 8; r++) {
        const row = board[r];
        for (let c = 0; c < 8; c++) {
            const p = row[c];
            if (!p) continue;

            const idxWhite = r * 8 + c;
            const idxBlack = (7 - r) * 8 + c;
            const type = p.type;
            gamePhase += PHASE_WEIGHT[type];

            if (p.color === 'w') {
                mgWhite += MG_VALUE[type] + MG_PST[type][idxWhite];
                egWhite += EG_VALUE[type] + EG_PST[type][idxWhite];
                if (type === 'b') whiteBishops++;
            } else {
                mgBlack += MG_VALUE[type] + MG_PST[type][idxBlack];
                egBlack += EG_VALUE[type] + EG_PST[type][idxBlack];
                if (type === 'b') blackBishops++;
            }
        }
    }

    if (whiteBishops >= 2) {
        mgWhite += 30;
        egWhite += 45;
    }
    if (blackBishops >= 2) {
        mgBlack += 30;
        egBlack += 45;
    }

    const mgPhase = Math.min(24, gamePhase);
    const egPhase = 24 - mgPhase;

    const mgScore = mgWhite - mgBlack;
    const egScore = egWhite - egBlack;
    const whiteEval = Math.round((mgScore * mgPhase + egScore * egPhase) / 24);

    return chess.turn() === 'w' ? whiteEval : -whiteEval;
}

function scoreMoveForOrdering(m: Move, ply: number, ttMove: string): number {
    const uci = moveToUci(m);
    if (uci === ttMove) return 100000;

    let score = 0;
    if (m.captured) {
        const victim = MG_VALUE[m.captured] || 100;
        const attacker = MG_VALUE[m.piece] || 100;
        score += 20000 + victim * 10 - attacker;
    }
    if (m.promotion) {
        score += 15000 + (MG_VALUE[m.promotion] || 900);
    }
    if (!m.captured && !m.promotion) {
        const k = killers[ply];
        if (k) {
            if (uci === k[0]) return 9000;
            if (uci === k[1]) return 8000;
        }
        score += historyHeuristic.get(`${m.color}:${uci}`) || 0;
    }
    if (m.san.includes('+')) score += 400;
    return score;
}

function quiescence(chess: Chess, alpha: number, beta: number, qDepth: number): number {
    nodesVisited++;
    if ((nodesVisited & 1023) === 0 && Date.now() >= deadlineMs) {
        stopRequested = true;
        return 0;
    }

    const inCheck = chess.inCheck();
    if (!inCheck) {
        const standPat = evaluateStatic(chess);
        if (standPat >= beta) return beta;
        if (standPat > alpha) alpha = standPat;
        if (qDepth <= 0) return standPat;
    } else if (qDepth <= -2) {
        return evaluateStatic(chess);
    }

    const legalMoves = chess.moves({ verbose: true });
    if (legalMoves.length === 0) {
        return inCheck ? -MATE_SCORE : 0;
    }

    const tactical = inCheck
        ? legalMoves
        : legalMoves.filter((m) => m.captured || m.promotion);

    tactical.sort((a, b) => scoreMoveForOrdering(b, 0, '') - scoreMoveForOrdering(a, 0, ''));

    for (let i = 0; i < tactical.length; i++) {
        const m = tactical[i];
        chess.move(m);
        const score = -quiescence(chess, -beta, -alpha, qDepth - 1);
        chess.undo();

        if (stopRequested) return 0;
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
    }

    return alpha;
}

function negamax(
    chess: Chess,
    depth: number,
    alpha: number,
    beta: number,
    ply: number
): number {
    nodesVisited++;
    if ((nodesVisited & 1023) === 0 && Date.now() >= deadlineMs) {
        stopRequested = true;
        return 0;
    }

    if (ply > 0 && (chess.isThreefoldRepetition() || chess.isInsufficientMaterial())) {
        return 0;
    }

    const fenKey = chess.fen();
    const alphaOrig = alpha;
    const cached = tt.get(fenKey);
    if (cached && cached.depth >= depth && ply > 0) {
        if (cached.flag === 0) return cached.score;
        if (cached.flag === 1 && cached.score > alpha) alpha = cached.score;
        else if (cached.flag === 2 && cached.score < beta) beta = cached.score;
        if (alpha >= beta) return cached.score;
    }

    const inCheck = chess.inCheck();
    const effectiveDepth = inCheck && ply < 10 ? depth + 1 : depth;

    if (effectiveDepth <= 0) {
        return quiescence(chess, alpha, beta, 4);
    }

    const moves = chess.moves({ verbose: true });
    if (moves.length === 0) {
        if (inCheck) {
            return -(MATE_SCORE - ply);
        }
        return 0;
    }

    const ttMove = cached?.bestUci || '';
    moves.sort((a, b) => scoreMoveForOrdering(b, ply, ttMove) - scoreMoveForOrdering(a, ply, ttMove));

    let bestScore = -INF;
    let bestUci = moveToUci(moves[0]);

    for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        chess.move(m);
        const score = -negamax(chess, effectiveDepth - 1, -beta, -alpha, ply + 1);
        chess.undo();

        if (stopRequested) return 0;

        if (score > bestScore) {
            bestScore = score;
            bestUci = moveToUci(m);
        }
        if (score > alpha) {
            alpha = score;
        }
        if (alpha >= beta) {
            if (!m.captured && !m.promotion && ply < killers.length) {
                const uci = moveToUci(m);
                if (killers[ply][0] !== uci) {
                    killers[ply][1] = killers[ply][0];
                    killers[ply][0] = uci;
                }
                const hKey = `${m.color}:${uci}`;
                historyHeuristic.set(hKey, (historyHeuristic.get(hKey) || 0) + effectiveDepth * effectiveDepth);
            }
            break;
        }
    }

    if (!stopRequested) {
        if (tt.size > MAX_TT_SIZE) {
            tt.clear();
        }
        let flag: TTFlag = 0;
        if (bestScore <= alphaOrig) flag = 2;
        else if (bestScore >= beta) flag = 1;
        tt.set(fenKey, { depth: effectiveDepth, score: bestScore, flag, bestUci });
    }

    return bestScore;
}

function setPositionFromSpec(spec: string) {
    const trimmed = (spec || '').trim();
    const next = new Chess();

    if (!trimmed || trimmed === 'startpos') {
        currentChess = next;
        return;
    }

    let movesPart = '';
    if (trimmed.startsWith('startpos')) {
        const idx = trimmed.indexOf('moves ');
        if (idx !== -1) {
            movesPart = trimmed.slice(idx + 6).trim();
        }
    } else if (trimmed.startsWith('fen ')) {
        const idx = trimmed.indexOf(' moves ');
        const fenStr = idx !== -1 ? trimmed.slice(4, idx).trim() : trimmed.slice(4).trim();
        try {
            next.load(fenStr);
        } catch {
            // keep default startpos if malformed
        }
        if (idx !== -1) {
            movesPart = trimmed.slice(idx + 7).trim();
        }
    }

    if (movesPart) {
        const tokens = movesPart.split(/\s+/);
        for (const tok of tokens) {
            if (tok.length < 4) continue;
            const from = tok.slice(0, 2) as Square;
            const to = tok.slice(2, 4) as Square;
            const promotion = tok.length >= 5 ? (tok[4] as PieceSymbol) : undefined;
            try {
                next.move({ from, to, promotion });
            } catch {
                break;
            }
        }
    }

    currentChess = next;
}

function parseGoParams(spec: string): { requestedDepth: number; hasMovetime: boolean; movetimeMs: number } {
    const parts = (spec || '').trim().split(/\s+/);
    let requestedDepth = 4;
    let movetimeMs = 0;
    let hasMovetime = false;

    for (let i = 0; i < parts.length; i++) {
        if (parts[i] === 'depth' && parts[i + 1]) {
            requestedDepth = Math.max(1, parseInt(parts[i + 1], 10) || 4);
        } else if (parts[i] === 'movetime' && parts[i + 1]) {
            movetimeMs = Math.max(50, parseInt(parts[i + 1], 10) || 800);
            hasMovetime = true;
        }
    }

    return { requestedDepth, hasMovetime, movetimeMs };
}

function emitEvaluation(score: number) {
    if (Math.abs(score) >= MATE_SCORE - 100) {
        const plies = Math.max(1, MATE_SCORE - Math.abs(score));
        const mateMoves = Math.ceil(plies / 2) * (score > 0 ? 1 : -1);
        self.postMessage({
            type: 'evaluation',
            data: {
                type: 'mate',
                value: mateMoves,
            },
        });
    } else {
        self.postMessage({
            type: 'evaluation',
            data: {
                type: 'cp',
                value: score,
            },
        });
    }
}

function runSearch(goSpec: string) {
    const { requestedDepth, hasMovetime, movetimeMs } = parseGoParams(goSpec);
    const chess = new Chess(currentChess.fen());
    const legalMoves = chess.moves({ verbose: true });

    if (legalMoves.length === 0) {
        const terminalScore = chess.inCheck() ? -MATE_SCORE : 0;
        emitEvaluation(terminalScore);
        self.postMessage({ type: 'bestmove', move: '' });
        return;
    }

    // Map UCI depth request to calibrated JS search depth & time budget:
    // - Easy AI sends `depth 2 movetime 500` -> targetDepth 2 with slight human variety
    // - Medium AI sends `depth 8 movetime 2000` -> targetDepth 3 ( ~700ms max )
    // - Hard AI sends `depth 15 movetime 5000` -> targetDepth 4-5 ( ~1400ms max )
    // - Hint sends `depth 15` (no movetime) -> targetDepth 4 ( ~550ms max )
    // - GameAnalysis sends `depth 10` per ply -> targetDepth 2 + quiescence (~25ms/ply!)
    let targetDepth = 3;
    let budgetMs = 600;
    let easyVariety = false;

    if (requestedDepth <= 2) {
        targetDepth = 2;
        budgetMs = 280;
        easyVariety = true;
    } else if (requestedDepth <= 8) {
        targetDepth = 3;
        budgetMs = Math.min(movetimeMs || 700, 750);
    } else if (!hasMovetime && requestedDepth === 10) {
        // Post-game multi-move batch analysis
        targetDepth = 2;
        budgetMs = 80;
    } else if (!hasMovetime) {
        // Hint calculation
        targetDepth = 4;
        budgetMs = 650;
    } else {
        // Hard AI
        targetDepth = 5;
        budgetMs = Math.min(movetimeMs, 1400);
    }

    // Check opening book for AI moves (when hasMovetime is true)
    const fenPrefix = chess.fen().split(' ').slice(0, 2).join(' ');
    const bookCandidates = hasMovetime ? OPENING_BOOK[fenPrefix] : undefined;
    if (bookCandidates && bookCandidates.length > 0) {
        const validBookMoves = bookCandidates.filter((uci) =>
            legalMoves.some((m) => moveToUci(m) === uci)
        );
        if (validBookMoves.length > 0) {
            const chosen = validBookMoves[Math.floor(Math.random() * validBookMoves.length)];
            const evalCp = evaluateStatic(chess);
            emitEvaluation(evalCp);
            self.postMessage({ type: 'bestmove', move: chosen });
            return;
        }
    }

    stopRequested = false;
    nodesVisited = 0;
    deadlineMs = Date.now() + budgetMs;

    let bestMoveUci = moveToUci(legalMoves[0]);
    let bestScore = evaluateStatic(chess);
    const rootScores: Array<{ uci: string; score: number }> = [];

    // Iterative deepening from depth 1 .. targetDepth
    for (let d = 1; d <= targetDepth; d++) {
        const orderedMoves = [...legalMoves].sort((a, b) => {
            if (moveToUci(a) === bestMoveUci) return -1;
            if (moveToUci(b) === bestMoveUci) return 1;
            return scoreMoveForOrdering(b, 0, bestMoveUci) - scoreMoveForOrdering(a, 0, bestMoveUci);
        });

        let iterBestMove = bestMoveUci;
        let iterBestScore = -INF;
        let alpha = -INF;
        const beta = INF;
        const currentIterScores: Array<{ uci: string; score: number }> = [];

        for (let i = 0; i < orderedMoves.length; i++) {
            const m = orderedMoves[i];
            chess.move(m);
            const score = -negamax(chess, d - 1, -beta, -alpha, 1);
            chess.undo();

            if (stopRequested) break;

            const uci = moveToUci(m);
            currentIterScores.push({ uci, score });

            if (score > iterBestScore) {
                iterBestScore = score;
                iterBestMove = uci;
            }
            if (score > alpha) {
                alpha = score;
            }
        }

        if (!stopRequested && currentIterScores.length > 0) {
            bestMoveUci = iterBestMove;
            bestScore = iterBestScore;
            rootScores.length = 0;
            rootScores.push(...currentIterScores);
        } else {
            break;
        }

        // Stop early if forced mate is already found
        if (Math.abs(bestScore) >= MATE_SCORE - 50) {
            break;
        }
    }

    // Add slight natural variety on Easy difficulty among reasonable moves
    if (easyVariety && rootScores.length > 1) {
        rootScores.sort((a, b) => b.score - a.score);
        const topPool = rootScores.filter((item) => bestScore - item.score <= 95).slice(0, 3);
        const picked = topPool[Math.floor(Math.random() * topPool.length)];
        if (picked) {
            bestMoveUci = picked.uci;
            bestScore = picked.score;
        }
    }

    emitEvaluation(bestScore);
    self.postMessage({ type: 'bestmove', move: bestMoveUci });
}

self.onmessage = (e: MessageEvent) => {
    const { type, data } = e.data || {};

    switch (type) {
        case 'init':
            self.postMessage({ type: 'ready' });
            break;
        case 'position':
            setPositionFromSpec(typeof data === 'string' ? data : 'startpos');
            break;
        case 'go':
            runSearch(typeof data === 'string' ? data : 'depth 4');
            break;
        case 'stop':
            stopRequested = true;
            break;
        case 'quit':
            stopRequested = true;
            tt.clear();
            historyHeuristic.clear();
            break;
    }
};
