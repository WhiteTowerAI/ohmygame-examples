import { useState, useEffect } from 'react';
import { Chess, Move } from 'chess.js';

interface MoveAnalysis {
    move: Move;
    evaluation: number;
    classification: 'brilliant' | 'good' | 'inaccuracy' | 'mistake' | 'blunder' | 'book';
    bestMove?: string;
    evalDrop?: number;
}

interface GameAnalysisProps {
    pgn: string;
    winner: string | null;
    onClose: () => void;
    onNavigateToMove: (moveIndex: number) => void;
}

export const GameAnalysis = ({ pgn, winner, onClose, onNavigateToMove }: GameAnalysisProps) => {
    const [analyzing, setAnalyzing] = useState(true);
    const [moveAnalyses, setMoveAnalyses] = useState<MoveAnalysis[]>([]);
    const [whiteAccuracy, setWhiteAccuracy] = useState(0);
    const [blackAccuracy, setBlackAccuracy] = useState(0);
    const [currentMoveIndex, setCurrentMoveIndex] = useState(-1);

    useEffect(() => {
        let cancelled = false;
        const worker = new Worker(
            new URL('../workers/chessEngine.worker.ts', import.meta.url),
            { type: 'module' }
        );

        const runAnalysis = async () => {
            setAnalyzing(true);
            const fullGame = new Chess();
            if (pgn.trim()) {
                try {
                    fullGame.loadPgn(pgn);
                } catch {
                    // keep empty if invalid
                }
            }
            const moves = fullGame.history({ verbose: true });

            worker.postMessage({ type: 'init' });

            const analyses: MoveAnalysis[] = [];
            let previousWhiteEval = 0;
            const replayGame = new Chess();

            for (let i = 0; i < moves.length; i++) {
                if (cancelled) break;

                replayGame.move(moves[i].san);
                const moverColor = moves[i].color; // 'w' or 'b'
                const sideToMoveNow = replayGame.turn();

                const whiteEvalAfterMove = await new Promise<number>((resolve) => {
                    let latestEval = previousWhiteEval;
                    const timeout = setTimeout(() => resolve(latestEval), 1200);

                    worker.onmessage = (e) => {
                        const { type, data } = e.data || {};
                        if (type === 'evaluation' && data) {
                            let score = Number(data.value) || 0;
                            if (data.type === 'mate') {
                                score = score > 0 ? 10000 : -10000;
                            }
                            if (sideToMoveNow === 'b') {
                                score = -score;
                            }
                            latestEval = score;
                        } else if (type === 'bestmove') {
                            clearTimeout(timeout);
                            resolve(latestEval);
                        }
                    };

                    const historyStr = replayGame
                        .history({ verbose: true })
                        .map((m) => m.from + m.to + (m.promotion || ''))
                        .join(' ');
                    worker.postMessage({
                        type: 'position',
                        data: historyStr ? `startpos moves ${historyStr}` : 'startpos',
                    });
                    worker.postMessage({ type: 'go', data: 'depth 10' });
                });

                // Centipawn loss from the mover's perspective
                const moverDelta =
                    moverColor === 'w'
                        ? previousWhiteEval - whiteEvalAfterMove
                        : whiteEvalAfterMove - previousWhiteEval;
                const cpLoss = Math.max(0, moverDelta);
                const classification = classifyMove(cpLoss, i);

                analyses.push({
                    move: moves[i],
                    evaluation: whiteEvalAfterMove,
                    classification,
                    evalDrop: cpLoss,
                });

                previousWhiteEval = whiteEvalAfterMove;
                if (!cancelled) {
                    setMoveAnalyses([...analyses]);
                }
            }

            if (!cancelled) {
                setMoveAnalyses(analyses);
                calculateAccuracy(analyses);
                setAnalyzing(false);
            }
        };

        void runAnalysis();

        return () => {
            cancelled = true;
            worker.postMessage({ type: 'quit' });
            worker.terminate();
        };
    }, [pgn]);

    const classifyMove = (cpLoss: number, moveIndex: number): MoveAnalysis['classification'] => {
        if (moveIndex < 4 && cpLoss < 35) return 'book';
        if (cpLoss <= 12) return 'brilliant';
        if (cpLoss <= 45) return 'good';
        if (cpLoss <= 100) return 'inaccuracy';
        if (cpLoss <= 220) return 'mistake';
        return 'blunder';
    };

    const calculateAccuracy = (analyses: MoveAnalysis[]) => {
        const whiteMoves = analyses.filter((_, i) => i % 2 === 0);
        const blackMoves = analyses.filter((_, i) => i % 2 === 1);

        const calcSideAccuracy = (sideMoves: MoveAnalysis[]) => {
            if (sideMoves.length === 0) return 100;
            const totalLoss = sideMoves.reduce((sum, m) => sum + (m.evalDrop || 0), 0);
            const avgLoss = totalLoss / sideMoves.length;
            return Math.max(5, Math.min(100, Math.round(100 * Math.exp(-0.0045 * avgLoss))));
        };

        setWhiteAccuracy(calcSideAccuracy(whiteMoves));
        setBlackAccuracy(calcSideAccuracy(blackMoves));
    };

    const getClassificationColor = (classification: MoveAnalysis['classification']) => {
        switch (classification) {
            case 'brilliant':
                return '#00ff88';
            case 'good':
                return '#88ff88';
            case 'book':
                return '#94a3b8';
            case 'inaccuracy':
                return '#ffcc00';
            case 'mistake':
                return '#ff8800';
            case 'blunder':
                return '#ff4444';
            default:
                return '#ffffff';
        }
    };

    const getClassificationSymbol = (classification: MoveAnalysis['classification']) => {
        switch (classification) {
            case 'brilliant':
                return '!!';
            case 'good':
                return '!';
            case 'inaccuracy':
                return '?!';
            case 'mistake':
                return '?';
            case 'blunder':
                return '??';
            default:
                return '';
        }
    };

    const getMoveStats = (color: 'w' | 'b') => {
        const sideMoves = moveAnalyses.filter((_, i) => (color === 'w' ? i % 2 === 0 : i % 2 === 1));
        return {
            brilliant: sideMoves.filter((m) => m.classification === 'brilliant').length,
            good: sideMoves.filter((m) => m.classification === 'good').length,
            inaccuracy: sideMoves.filter((m) => m.classification === 'inaccuracy').length,
            mistake: sideMoves.filter((m) => m.classification === 'mistake').length,
            blunder: sideMoves.filter((m) => m.classification === 'blunder').length,
        };
    };

    if (analyzing) {
        return (
            <div
                style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(0, 0, 0, 0.9)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 3000,
                }}
            >
                <div
                    style={{
                        background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
                        padding: '40px',
                        borderRadius: '20px',
                        textAlign: 'center',
                        border: '2px solid rgba(255, 255, 255, 0.1)',
                    }}
                >
                    <div
                        style={{
                            width: '60px',
                            height: '60px',
                            border: '4px solid rgba(255, 255, 255, 0.1)',
                            borderTop: '4px solid #00ff88',
                            borderRadius: '50%',
                            margin: '0 auto 20px',
                            animation: 'spin 1s linear infinite',
                        }}
                    />
                    <h2 style={{ color: 'white', marginBottom: '10px' }}>Analyzing Game...</h2>
                    <p style={{ color: 'rgba(255, 255, 255, 0.6)' }}>
                        Evaluated {moveAnalyses.length} plies
                    </p>
                </div>
                <style>{`
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                `}</style>
            </div>
        );
    }

    const whiteStats = getMoveStats('w');
    const blackStats = getMoveStats('b');

    return (
        <div
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(0, 0, 0, 0.95)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 3000,
                padding: '20px',
                overflow: 'auto',
            }}
        >
            <div
                style={{
                    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
                    borderRadius: '20px',
                    maxWidth: '1200px',
                    width: '100%',
                    maxHeight: '90vh',
                    overflow: 'auto',
                    border: '2px solid rgba(255, 255, 255, 0.1)',
                    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
                }}
            >
                <div
                    style={{
                        padding: '30px',
                        borderBottom: '2px solid rgba(255, 255, 255, 0.1)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                    }}
                >
                    <div>
                        <h1 style={{ color: 'white', margin: 0, fontSize: '32px' }}>📊 Game Analysis</h1>
                        <p style={{ color: 'rgba(255, 255, 255, 0.6)', margin: '5px 0 0' }}>
                            Result: {winner === 'Draw' ? 'Draw' : `${winner} wins`}
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        style={{
                            background: 'rgba(255, 255, 255, 0.1)',
                            border: '2px solid rgba(255, 255, 255, 0.2)',
                            color: 'white',
                            padding: '12px 24px',
                            borderRadius: '10px',
                            cursor: 'pointer',
                            fontSize: '16px',
                            transition: 'all 0.3s',
                        }}
                    >
                        ✕ Close
                    </button>
                </div>

                <div
                    style={{
                        padding: '30px',
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '20px',
                    }}
                >
                    <div
                        style={{
                            background: 'rgba(255, 255, 255, 0.05)',
                            padding: '25px',
                            borderRadius: '15px',
                            border: '2px solid rgba(255, 255, 255, 0.1)',
                        }}
                    >
                        <h3 style={{ color: 'white', margin: '0 0 15px', fontSize: '20px' }}>⚪ White</h3>
                        <div
                            style={{
                                fontSize: '48px',
                                fontWeight: 'bold',
                                color: '#00ff88',
                                marginBottom: '15px',
                            }}
                        >
                            {whiteAccuracy}%
                        </div>
                        <div style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: '14px' }}>
                            <div>✨ Brilliant: {whiteStats.brilliant}</div>
                            <div>✓ Good: {whiteStats.good}</div>
                            <div>⚠ Inaccuracies: {whiteStats.inaccuracy}</div>
                            <div>❌ Mistakes: {whiteStats.mistake}</div>
                            <div>💥 Blunders: {whiteStats.blunder}</div>
                        </div>
                    </div>

                    <div
                        style={{
                            background: 'rgba(0, 0, 0, 0.3)',
                            padding: '25px',
                            borderRadius: '15px',
                            border: '2px solid rgba(255, 255, 255, 0.1)',
                        }}
                    >
                        <h3 style={{ color: 'white', margin: '0 0 15px', fontSize: '20px' }}>⚫ Black</h3>
                        <div
                            style={{
                                fontSize: '48px',
                                fontWeight: 'bold',
                                color: '#00ff88',
                                marginBottom: '15px',
                            }}
                        >
                            {blackAccuracy}%
                        </div>
                        <div style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: '14px' }}>
                            <div>✨ Brilliant: {blackStats.brilliant}</div>
                            <div>✓ Good: {blackStats.good}</div>
                            <div>⚠ Inaccuracies: {blackStats.inaccuracy}</div>
                            <div>❌ Mistakes: {blackStats.mistake}</div>
                            <div>💥 Blunders: {blackStats.blunder}</div>
                        </div>
                    </div>
                </div>

                {/* Evaluation Graph */}
                <div style={{ padding: '0 30px 30px' }}>
                    <h3 style={{ color: 'white', marginBottom: '15px', fontSize: '20px' }}>
                        📈 Evaluation Graph
                    </h3>
                    <div
                        style={{
                            background: 'rgba(0, 0, 0, 0.3)',
                            borderRadius: '15px',
                            padding: '20px',
                            height: '200px',
                            position: 'relative',
                        }}
                    >
                        {moveAnalyses.length > 0 && (
                            <svg width="100%" height="100%" viewBox="0 0 1000 200" preserveAspectRatio="none">
                                <line
                                    x1="0"
                                    y1="100"
                                    x2="1000"
                                    y2="100"
                                    stroke="rgba(255,255,255,0.2)"
                                    strokeWidth="1"
                                />
                                <polyline
                                    points={moveAnalyses
                                        .map((m, i) => {
                                            const x = (i / Math.max(1, moveAnalyses.length - 1)) * 1000;
                                            const y = 100 - Math.min(95, Math.max(-95, m.evaluation / 5));
                                            return `${x},${y}`;
                                        })
                                        .join(' ')}
                                    fill="none"
                                    stroke="#00ff88"
                                    strokeWidth="2.5"
                                />
                                {moveAnalyses.map((m, i) => {
                                    if ((m.evalDrop || 0) > 100) {
                                        const x = (i / Math.max(1, moveAnalyses.length - 1)) * 1000;
                                        const y = 100 - Math.min(95, Math.max(-95, m.evaluation / 5));
                                        return <circle key={i} cx={x} cy={y} r="5" fill="#ff4444" opacity="0.85" />;
                                    }
                                    return null;
                                })}
                            </svg>
                        )}
                    </div>
                </div>

                <div style={{ padding: '0 30px 30px' }}>
                    <h3 style={{ color: 'white', marginBottom: '15px', fontSize: '20px' }}>
                        📝 Move by Move Analysis
                    </h3>
                    <div
                        style={{
                            background: 'rgba(0, 0, 0, 0.3)',
                            borderRadius: '15px',
                            padding: '20px',
                            maxHeight: '400px',
                            overflow: 'auto',
                        }}
                    >
                        {moveAnalyses.map((analysis, index) => {
                            const moveNumber = Math.floor(index / 2) + 1;
                            const isWhite = index % 2 === 0;

                            return (
                                <div
                                    key={index}
                                    onClick={() => {
                                        setCurrentMoveIndex(index);
                                        onNavigateToMove(index);
                                    }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        padding: '12px',
                                        marginBottom: '8px',
                                        background:
                                            currentMoveIndex === index
                                                ? 'rgba(0, 255, 136, 0.2)'
                                                : 'rgba(255, 255, 255, 0.05)',
                                        borderRadius: '10px',
                                        cursor: 'pointer',
                                        border: '2px solid',
                                        borderColor: currentMoveIndex === index ? '#00ff88' : 'transparent',
                                        transition: 'all 0.2s',
                                    }}
                                >
                                    <div
                                        style={{
                                            width: '40px',
                                            color: 'rgba(255, 255, 255, 0.5)',
                                            fontSize: '14px',
                                        }}
                                    >
                                        {isWhite ? `${moveNumber}.` : '...'}
                                    </div>
                                    <div
                                        style={{
                                            flex: 1,
                                            color: 'white',
                                            fontSize: '16px',
                                            fontWeight: '500',
                                        }}
                                    >
                                        {analysis.move.san}
                                    </div>
                                    <div
                                        style={{
                                            color: getClassificationColor(analysis.classification),
                                            fontSize: '18px',
                                            fontWeight: 'bold',
                                            marginRight: '10px',
                                        }}
                                    >
                                        {getClassificationSymbol(analysis.classification)}
                                    </div>
                                    <div
                                        style={{
                                            color: 'rgba(255, 255, 255, 0.6)',
                                            fontSize: '14px',
                                            minWidth: '60px',
                                            textAlign: 'right',
                                        }}
                                    >
                                        {analysis.evaluation > 0 ? '+' : ''}
                                        {(analysis.evaluation / 100).toFixed(1)}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
};
