'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { useGameHistory } from '@/lib/useGameHistory';
import * as Fanorona from '@/lib/games/fanorona';
import type { Position, FanoronaMove, CaptureType } from '@/lib/games/fanorona';
import GameControls from '@/components/GameControls';
import GameInstructions from '@/components/GameInstructions';
import { useI18n } from '@/lib/I18nContext';
import { useOnlineGame } from '@/lib/useOnlineGame';

const ROWS = 5;
const COLS = 9;
const CELL = 56;
const PAD = 36;
const W = (COLS - 1) * CELL + 2 * PAD;
const H = (ROWS - 1) * CELL + 2 * PAD;

export default function FanoronaGame() {
    const history = useGameHistory(Fanorona.createInitialState());
    const state = history.currentState;
    const { t, locale } = useI18n();
    const [selected, setSelected] = useState<Position | null>(null);
    const [validMoves, setValidMoves] = useState<FanoronaMove[]>([]);
    const [captureChoice, setCaptureChoice] = useState<{ approach: FanoronaMove; withdrawal: FanoronaMove; to: Position } | null>(null);
    const [rotated, setRotated] = useState(false);
    const online = useOnlineGame();
    const clearSelection = useCallback(() => {
        setSelected(null);
        setValidMoves([]);
        setCaptureChoice(null);
    }, []);

    const executeMove = useCallback((move: FanoronaMove) => {
        const desc = Fanorona.getMoveDescription(move, state.currentPlayer);
        const result = Fanorona.makeMove(state, move);
        if (result) {
            history.push(result, desc);
            // Send to opponent if turn ended (no chain continues)
            if (online && !result.chainPiece) {
                online.sendMove(result, desc);
            }
            clearSelection();
        }
    }, [state, history, clearSelection, online]);

    const handleClick = useCallback((row: number, col: number) => {
        if (state.gameOver || captureChoice) return;
        if (online?.isOnline && !online.isMyTurn) return;
        const piece = state.board[row][col];

        if (selected) {
            const movesTo = validMoves.filter(m => m.to.row === row && m.to.col === col);
            if (movesTo.length === 1) {
                executeMove(movesTo[0]);
                return;
            }
            if (movesTo.length === 2) {
                // Both approach and withdrawal possible - ask user
                const approach = movesTo.find(m => m.captureType === 'approach')!;
                const withdrawal = movesTo.find(m => m.captureType === 'withdrawal')!;
                setCaptureChoice({ approach, withdrawal, to: { row, col } });
                return;
            }
            if (movesTo.length === 0) {
                if (piece && piece === state.currentPlayer && (!state.chainPiece || (state.chainPiece.row === row && state.chainPiece.col === col))) {
                    setSelected({ row, col });
                    setValidMoves(Fanorona.getAllValidMoves(state, { row, col }));
                    return;
                }
                clearSelection();
            }
        } else {
            if (state.chainPiece) {
                if (row === state.chainPiece.row && col === state.chainPiece.col) {
                    setSelected({ row, col });
                    setValidMoves(Fanorona.getAllValidMoves(state, { row, col }));
                }
            } else if (piece && piece === state.currentPlayer) {
                const moves = Fanorona.getAllValidMoves(state, { row, col });
                if (moves.length > 0) {
                    setSelected({ row, col });
                    setValidMoves(moves);
                }
            }
        }
    }, [state, selected, validMoves, captureChoice, executeMove, clearSelection, online]);

    const handleEndChain = useCallback(() => {
        const result = Fanorona.endChainCapture(state);
        const desc = `${state.currentPlayer === 'white' ? '○' : '●'} ends chain`;
        history.push(result, desc);
        if (online) online.sendMove(result, desc);
        clearSelection();
    }, [state, history, clearSelection, online]);

    const moveTargets = useMemo(() => {
        const targets = new Map<string, boolean>();
        validMoves.forEach(m => targets.set(`${m.to.row},${m.to.col}`, m.captures.length > 0));
        return targets;
    }, [validMoves]);

    const wName = locale === 'zh' ? '○ 白方' : '○ White';
    const bName = locale === 'zh' ? '● 黑方' : '● Black';
    const cur = state.currentPlayer === 'white' ? wName : bName;
    const winner = state.winner === 'white' ? wName : bName;

    // Receive opponent moves
    useEffect(() => {
        if (!online?.latestOpponentState) return;
        const { gameState, notation } = online.latestOpponentState;
        history.push(gameState as typeof state, notation);
        online.ackOpponentState();
        clearSelection();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [online?.latestOpponentState]);

    const statusText = state.winner
        ? t('wins', winner)
        : state.chainPiece
            ? t('chainCapture', cur)
            : t('turn', cur);

    return (
        <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start justify-center p-4 h-[calc(100vh-56px)] overflow-hidden">
            <GameInstructions title={locale === 'zh' ? '迂棋 — 玩法说明' : 'Fanorona (迂棋) — How to Play'}>
                {locale === 'zh' ? (<>
                    <p><strong>迂棋</strong>是马达加斯加传统棋盘游戏，在5×9格上进行。</p>
                    <p><strong>设置：</strong>每方22枚棋子。白方先行。</p>
                    <p><strong>吃子方式 — 两种方法：</strong></p>
                    <ul className="list-disc list-inside ml-2">
                        <li><strong>靠近吃：</strong>向敌方棋子方向移动 — 该方向上所有连续敌方棋子被吃。</li>
                        <li><strong>远离吃：</strong>远离敌方棋子方向移动 — 反方向上所有连续敌方棋子被吃。</li>
                    </ul>
                    <p><strong>强制吃子：</strong>如果可以吃子，必须吃。</p>
                    <p><strong>连续吃子：</strong>吃子后，同一棋子可以继续向不同方向吃子（不能反向）。</p>
                    <p><strong>对角线：</strong>行+列为偶数的位置有8个方向；其他位置只有4个方向。</p>
                    <p><strong>获胜：</strong>吃光对方所有棋子！</p>
                </>) : (<>
                    <p><strong>Fanorona</strong> is a traditional Malagasy (Madagascar) board game played on a 5×9 grid.</p>
                    <p><strong>Setup:</strong> Each player starts with 22 pieces. White moves first.</p>
                    <p><strong>Capturing — two methods:</strong></p>
                    <ul className="list-disc list-inside ml-2">
                        <li><strong>Approach:</strong> Move toward an enemy piece — all enemy pieces in a continuous line in that direction are captured.</li>
                        <li><strong>Withdrawal:</strong> Move away from an enemy piece — all enemy pieces in a continuous line in the opposite direction are captured.</li>
                    </ul>
                    <p><strong>Mandatory capture:</strong> If a capture is available, you must make one.</p>
                    <p><strong>Chain captures:</strong> After capturing, the same piece may continue capturing in a different direction (cannot reverse).</p>
                    <p><strong>Diagonal lines:</strong> Positions where row+col is even have 8-way connectivity; others have only 4-way.</p>
                    <p><strong>Win:</strong> Capture all opponent pieces!</p>
                </>)}
            </GameInstructions>

            <div className="flex-1 flex flex-col items-center justify-center min-h-0 min-w-0 w-full lg:self-stretch">
                <svg
                    viewBox={`0 0 ${W} ${H}`}
                    className="w-full flex-1 min-h-0"
                    style={{ touchAction: 'none' }}
                >
                    <g transform={rotated ? `rotate(180 ${W / 2} ${H / 2})` : undefined}>
                        {/* Background */}
                        <rect width={W} height={H} rx="8" fill="#5C3D2E" />

                        {/* Grid lines */}
                        {Array.from({ length: ROWS }).map((_, r) => (
                            <line key={`h${r}`}
                                x1={PAD} y1={PAD + r * CELL}
                                x2={PAD + (COLS - 1) * CELL} y2={PAD + r * CELL}
                                stroke="#8B6914" strokeWidth="1.5"
                            />
                        ))}
                        {Array.from({ length: COLS }).map((_, c) => (
                            <line key={`v${c}`}
                                x1={PAD + c * CELL} y1={PAD}
                                x2={PAD + c * CELL} y2={PAD + (ROWS - 1) * CELL}
                                stroke="#8B6914" strokeWidth="1.5"
                            />
                        ))}

                        {/* Diagonal lines */}
                        {Array.from({ length: ROWS }).flatMap((_, r) =>
                            Array.from({ length: COLS }).flatMap((_, c) => {
                                if (!Fanorona.hasDiagonal(r, c)) return [];
                                const lines: React.ReactNode[] = [];
                                // Draw diagonals to adjacent diagonal-connected positions
                                if (r + 1 < ROWS && c + 1 < COLS)
                                    lines.push(
                                        <line key={`d1-${r}-${c}`}
                                            x1={PAD + c * CELL} y1={PAD + r * CELL}
                                            x2={PAD + (c + 1) * CELL} y2={PAD + (r + 1) * CELL}
                                            stroke="#8B6914" strokeWidth="1"
                                        />
                                    );
                                if (r + 1 < ROWS && c - 1 >= 0)
                                    lines.push(
                                        <line key={`d2-${r}-${c}`}
                                            x1={PAD + c * CELL} y1={PAD + r * CELL}
                                            x2={PAD + (c - 1) * CELL} y2={PAD + (r + 1) * CELL}
                                            stroke="#8B6914" strokeWidth="1"
                                        />
                                    );
                                return lines;
                            })
                        )}

                        {/* Move targets */}
                        {Array.from(moveTargets.entries()).map(([key, isCapture]) => {
                            const [r, c] = key.split(',').map(Number);
                            return (
                                <circle key={`mt-${key}`}
                                    cx={PAD + c * CELL} cy={PAD + r * CELL}
                                    r={isCapture ? 10 : 7}
                                    fill={isCapture ? 'rgba(239,68,68,0.4)' : 'rgba(59,130,246,0.4)'}
                                    stroke={isCapture ? 'rgba(239,68,68,0.6)' : 'rgba(59,130,246,0.6)'}
                                    strokeWidth="1.5"
                                />
                            );
                        })}

                        {/* Last move highlight */}
                        {state.lastMove && (
                            <>
                                <circle
                                    cx={PAD + state.lastMove.from.col * CELL}
                                    cy={PAD + state.lastMove.from.row * CELL}
                                    r={CELL * 0.42} fill="rgba(255,215,0,0.15)"
                                    stroke="#DAA520" strokeWidth="1"
                                />
                                <circle
                                    cx={PAD + state.lastMove.to.col * CELL}
                                    cy={PAD + state.lastMove.to.row * CELL}
                                    r={CELL * 0.42} fill="rgba(255,215,0,0.2)"
                                    stroke="#DAA520" strokeWidth="1.5"
                                />
                            </>
                        )}

                        {/* Pieces */}
                        {state.board.map((row, r) =>
                            row.map((piece, c) => {
                                if (piece === null) return null;
                                const cx = PAD + c * CELL;
                                const cy = PAD + r * CELL;
                                const isSel = selected?.row === r && selected?.col === c;
                                const isChain = state.chainPiece?.row === r && state.chainPiece?.col === c;

                                return (
                                    <g key={`p-${r}-${c}`}>
                                        <circle cx={cx + 1} cy={cy + 2} r={CELL * 0.35} fill="rgba(0,0,0,0.25)" />
                                        <circle
                                            cx={cx} cy={cy} r={CELL * 0.35}
                                            fill={piece === 'white' ? '#F0F0F0' : '#2a2a2a'}
                                            stroke={isSel || isChain ? '#FFD700' : piece === 'white' ? '#ccc' : '#555'}
                                            strokeWidth={isSel || isChain ? 2.5 : 1}
                                        />
                                        {piece === 'white' && (
                                            <circle cx={cx - 3} cy={cy - 3} r={4} fill="rgba(255,255,255,0.2)" />
                                        )}
                                    </g>
                                );
                            })
                        )}

                        {/* Clickable areas */}
                        {Array.from({ length: ROWS }).flatMap((_, r) =>
                            Array.from({ length: COLS }).map((_, c) => (
                                <circle
                                    key={`click-${r}-${c}`}
                                    cx={PAD + c * CELL} cy={PAD + r * CELL}
                                    r={CELL * 0.45}
                                    fill="transparent" className="cursor-pointer"
                                    onClick={() => handleClick(r, c)}
                                />
                            ))
                        )}
                    </g>
                </svg>

                {/* End chain button */}
                {state.chainPiece && !state.gameOver && (
                    <div className="flex justify-center mt-2">
                        <button
                            onClick={handleEndChain}
                            className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-500 transition-colors"
                        >
                            {t('endChain')}
                        </button>
                    </div>
                )}
            </div>

            {/* Capture choice dialog */}
            {captureChoice && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setCaptureChoice(null)}>
                    <div className="bg-th-elevated border border-th-border rounded-xl p-6 shadow-2xl flex flex-col items-center gap-4" onClick={e => e.stopPropagation()}>
                        <p className="text-th-text font-medium">{t('chooseCapture')}</p>
                        <div className="flex gap-4">
                            <button
                                onClick={() => { executeMove(captureChoice.approach); setCaptureChoice(null); }}
                                className="px-5 py-3 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-500 transition-colors"
                            >
                                {`${t('approach')} (×${captureChoice.approach.captures.length})`}
                            </button>
                            <button
                                onClick={() => { executeMove(captureChoice.withdrawal); setCaptureChoice(null); }}
                                className="px-5 py-3 bg-red-600 text-white rounded-lg font-bold hover:bg-red-500 transition-colors"
                            >
                                {`${t('withdrawal')} (×${captureChoice.withdrawal.captures.length})`}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <GameControls
                canUndo={history.canUndo}
                canRedo={history.canRedo}
                isInMockMode={history.isInMockMode}
                onUndo={() => { clearSelection(); history.undo(); }}
                onRedo={() => { clearSelection(); history.redo(); }}
                onEnterMock={history.enterMockMode}
                onExitMock={() => { clearSelection(); history.exitMockMode(); }}
                onNewGame={() => { clearSelection(); history.reset(Fanorona.createInitialState()); }}
                onRotate={() => setRotated(r => !r)}
                statusText={statusText}
                moveHistory={history.movePath}
                currentMoveIndex={history.currentIndex}
                onGoToMove={(idx) => { clearSelection(); history.goTo(idx); }}
                isOnline={!!online}
                isMyTurn={online?.isMyTurn}
                onlineBanner={online ? (online.isMyTurn ? t('yourTurn') : t('opponentTurn')) : undefined}
            />
        </div>
    );
}
