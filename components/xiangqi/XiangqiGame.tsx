'use client';

import { useState, useCallback, useEffect } from 'react';
import { useGameHistory } from '@/lib/useGameHistory';
import * as XQ from '@/lib/games/xiangqi';
import type { Position } from '@/lib/games/xiangqi';
import GameControls from '@/components/GameControls';
import GameInstructions from '@/components/GameInstructions';
import { useI18n } from '@/lib/I18nContext';
import { useOnlineGame } from '@/lib/useOnlineGame';

const ROWS = 10;
const COLS = 9;
const CELL = 56;
const PAD = 36;
const W = (COLS - 1) * CELL + 2 * PAD;
const H = (ROWS - 1) * CELL + 2 * PAD;

export default function XiangqiGame() {
    const history = useGameHistory(XQ.createInitialState());
    const state = history.currentState;
    const { t, locale } = useI18n();
    const [selected, setSelected] = useState<Position | null>(null);
    const [rotated, setRotated] = useState(false);
    const [validMoves, setValidMoves] = useState<Position[]>([]);
    const online = useOnlineGame();
    const clearSelection = useCallback(() => {
        setSelected(null);
        setValidMoves([]);
    }, []);

    const handleClick = useCallback((row: number, col: number) => {
        if (state.gameOver) return;
        if (online?.isOnline && !online.isMyTurn) return;
        const piece = state.board[row][col];

        if (selected) {
            if (validMoves.some(m => m.row === row && m.col === col)) {
                const desc = XQ.getMoveDescription(state, selected, { row, col });
                const result = XQ.makeMove(state, selected, { row, col });
                if (result) {
                    history.push(result, desc);
                    if (online) {
                        online.sendMove(result, desc);
                    }
                    clearSelection();
                    return;
                }
            }
            if (piece && piece.color === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(XQ.getValidMoves(state, { row, col }));
                return;
            }
            clearSelection();
        } else {
            if (piece && piece.color === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(XQ.getValidMoves(state, { row, col }));
            }
        }
    }, [state, selected, validMoves, history, clearSelection, online]);

    const isValidTarget = (r: number, c: number) => validMoves.some(m => m.row === r && m.col === c);
    const isLast = (r: number, c: number) =>
        state.lastMove && ((state.lastMove.from.row === r && state.lastMove.from.col === c) ||
            (state.lastMove.to.row === r && state.lastMove.to.col === c));

    const rName = locale === 'zh' ? '🔴 红方' : '🔴 Red';
    const bkName = locale === 'zh' ? '⚫ 黑方' : '⚫ Black';
    const cur = state.currentPlayer === 'red' ? rName : bkName;
    const winner = state.winner === 'red' ? rName : bkName;
    const statusText = state.isCheckmate
        ? t('checkmate', winner)
        : state.isCheck
            ? t('check', cur)
            : t('turn', cur);

    // Receive opponent moves
    useEffect(() => {
        if (!online?.latestOpponentState) return;
        const { gameState, notation } = online.latestOpponentState;
        history.push(gameState as typeof state, notation);
        online.ackOpponentState();
        clearSelection();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [online?.latestOpponentState]);

    return (
        <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start justify-center p-4 h-[calc(100vh-56px)] overflow-hidden">
            <GameInstructions title={locale === 'zh' ? '象棋 — 玩法说明' : 'Xiangqi (象棋) — How to Play'}>
                {locale === 'zh' ? (
                    <>
                        <p><strong>象棋</strong>在9×10的棋盘上进行，河界分隔两方阵地。</p>
                        <p><strong>棋子：</strong>将/帅、士/仕、象/相、马、车、炮、兵/卒。</p>
                        <p><strong>关键规则：</strong></p>
                        <ul className="list-disc list-inside ml-2">
                            <li>将帅和士只能在九宫格内移动。</li>
                            <li>象不能过河。</li>
                            <li>马可以被蹩腿。</li>
                            <li>炮需要隔一个棋子（炮架）才能吃子。</li>
                            <li>将帅不能在同一列上直接面对（飞将）。</li>
                        </ul>
                        <p><strong>目标：</strong>将杀或困毙对方将帅。</p>
                    </>
                ) : (
                    <>
                        <p><strong>Xiangqi</strong> (Chinese Chess) is played on a 9×10 board with a river dividing two territories.</p>
                        <p><strong>Pieces:</strong> General (帥/將), Advisor (仕/士), Elephant (相/象), Horse (馬), Chariot (車), Cannon (炮), Soldier (兵/卒).</p>
                        <p><strong>Key rules:</strong></p>
                        <ul className="list-disc list-inside ml-2">
                            <li>General and Advisors must stay within the palace (3×3 area).</li>
                            <li>Elephants cannot cross the river.</li>
                            <li>Horses can be blocked by pieces in their path (&quot;hobbling the horse&apos;s leg&quot;).</li>
                            <li>Cannons capture by jumping over exactly one piece (the &quot;screen&quot;).</li>
                            <li>Generals cannot face each other directly on the same file without pieces between.</li>
                        </ul>
                        <p><strong>Goal:</strong> Checkmate or stalemate the opponent&apos;s General.</p>
                    </>
                )}
            </GameInstructions>

            <div className="flex-1 flex items-center justify-center min-h-0 min-w-0 w-full lg:self-stretch">
                <svg
                    viewBox={`0 0 ${W} ${H}`}
                    className="w-full h-full"
                    style={{ touchAction: 'none' }}
                >
                    <g transform={rotated ? `rotate(180 ${W / 2} ${H / 2})` : undefined}>
                        {/* Board background */}
                        <rect width={W} height={H} rx="6" fill="#E8C37C" />
                        <rect x="4" y="4" width={W - 8} height={H - 8} rx="4" fill="none" stroke="#8B4513" strokeWidth="2" />

                        {/* Horizontal lines */}
                        {Array.from({ length: ROWS }).map((_, i) => (
                            <line key={`h${i}`}
                                x1={PAD} y1={PAD + i * CELL}
                                x2={PAD + (COLS - 1) * CELL} y2={PAD + i * CELL}
                                stroke="#5D4037" strokeWidth="1"
                            />
                        ))}

                        {/* Vertical lines - edges full, inner broken at river */}
                        <line x1={PAD} y1={PAD} x2={PAD} y2={PAD + (ROWS - 1) * CELL} stroke="#5D4037" strokeWidth="1" />
                        <line x1={PAD + (COLS - 1) * CELL} y1={PAD} x2={PAD + (COLS - 1) * CELL} y2={PAD + (ROWS - 1) * CELL} stroke="#5D4037" strokeWidth="1" />
                        {Array.from({ length: COLS - 2 }).map((_, i) => (
                            <g key={`v${i}`}>
                                <line x1={PAD + (i + 1) * CELL} y1={PAD} x2={PAD + (i + 1) * CELL} y2={PAD + 4 * CELL} stroke="#5D4037" strokeWidth="1" />
                                <line x1={PAD + (i + 1) * CELL} y1={PAD + 5 * CELL} x2={PAD + (i + 1) * CELL} y2={PAD + (ROWS - 1) * CELL} stroke="#5D4037" strokeWidth="1" />
                            </g>
                        ))}

                        {/* Palace diagonals */}
                        <line x1={PAD + 3 * CELL} y1={PAD} x2={PAD + 5 * CELL} y2={PAD + 2 * CELL} stroke="#5D4037" strokeWidth="1" />
                        <line x1={PAD + 5 * CELL} y1={PAD} x2={PAD + 3 * CELL} y2={PAD + 2 * CELL} stroke="#5D4037" strokeWidth="1" />
                        <line x1={PAD + 3 * CELL} y1={PAD + 7 * CELL} x2={PAD + 5 * CELL} y2={PAD + 9 * CELL} stroke="#5D4037" strokeWidth="1" />
                        <line x1={PAD + 5 * CELL} y1={PAD + 7 * CELL} x2={PAD + 3 * CELL} y2={PAD + 9 * CELL} stroke="#5D4037" strokeWidth="1" />

                        {/* River text */}
                        <text x={PAD + 0.5 * CELL} y={PAD + 4.55 * CELL} fontSize="22" fill="#8B4513" fontWeight="bold" fontFamily="serif" transform={rotated ? `rotate(180 ${PAD + 0.5 * CELL} ${PAD + 4.55 * CELL})` : undefined}>楚 河</text>
                        <text x={PAD + 5.5 * CELL} y={PAD + 4.55 * CELL} fontSize="22" fill="#8B4513" fontWeight="bold" fontFamily="serif" transform={rotated ? `rotate(180 ${PAD + 5.5 * CELL} ${PAD + 4.55 * CELL})` : undefined}>漢 界</text>

                        {/* Last move highlights */}
                        {state.lastMove && (
                            <>
                                <rect
                                    x={PAD + state.lastMove.from.col * CELL - CELL * 0.46}
                                    y={PAD + state.lastMove.from.row * CELL - CELL * 0.46}
                                    width={CELL * 0.92} height={CELL * 0.92}
                                    rx="4" fill="rgba(255,215,0,0.25)" stroke="#DAA520" strokeWidth="1"
                                />
                                <rect
                                    x={PAD + state.lastMove.to.col * CELL - CELL * 0.46}
                                    y={PAD + state.lastMove.to.row * CELL - CELL * 0.46}
                                    width={CELL * 0.92} height={CELL * 0.92}
                                    rx="4" fill="rgba(255,215,0,0.3)" stroke="#DAA520" strokeWidth="1.5"
                                />
                            </>
                        )}

                        {/* Valid move indicators */}
                        {validMoves.map(m => (
                            <circle
                                key={`vm-${m.row}-${m.col}`}
                                cx={PAD + m.col * CELL} cy={PAD + m.row * CELL}
                                r={state.board[m.row][m.col] ? CELL * 0.42 : 6}
                                fill={state.board[m.row][m.col] ? 'none' : 'rgba(59,130,246,0.5)'}
                                stroke={state.board[m.row][m.col] ? 'rgba(59,130,246,0.6)' : 'none'}
                                strokeWidth="2.5"
                            />
                        ))}

                        {/* Pieces */}
                        {state.board.map((row, r) =>
                            row.map((piece, c) => {
                                if (!piece) return null;
                                const isSel = selected?.row === r && selected?.col === c;
                                return (
                                    <g key={`p-${r}-${c}`} transform={`translate(${PAD + c * CELL},${PAD + r * CELL})`}>
                                        {/* Shadow */}
                                        <circle cx="1" cy="2" r={CELL * 0.42} fill="rgba(0,0,0,0.2)" />
                                        {/* Piece background */}
                                        <circle
                                            r={CELL * 0.42}
                                            fill={piece.color === 'red' ? '#FFF8E7' : '#FFF8E7'}
                                            stroke={isSel ? '#3B82F6' : piece.color === 'red' ? '#CC0000' : '#333'}
                                            strokeWidth={isSel ? 3 : 2}
                                        />
                                        {/* Inner ring */}
                                        <circle
                                            r={CELL * 0.35}
                                            fill="none"
                                            stroke={piece.color === 'red' ? '#CC0000' : '#333'}
                                            strokeWidth="0.5"
                                        />
                                        {/* Character */}
                                        <text
                                            textAnchor="middle"
                                            dominantBaseline="central"
                                            fontSize="20"
                                            fontWeight="bold"
                                            fontFamily="serif"
                                            fill={piece.color === 'red' ? '#CC0000' : '#222'}
                                            transform={rotated ? 'rotate(180)' : undefined}
                                        >
                                            {XQ.getPieceChar(piece)}
                                        </text>
                                    </g>
                                );
                            })
                        )}

                        {/* Clickable areas */}
                        {Array.from({ length: ROWS }).flatMap((_, r) =>
                            Array.from({ length: COLS }).map((_, c) => (
                                <rect
                                    key={`click-${r}-${c}`}
                                    x={PAD + c * CELL - CELL / 2}
                                    y={PAD + r * CELL - CELL / 2}
                                    width={CELL} height={CELL}
                                    fill="transparent"
                                    className="cursor-pointer"
                                    onClick={() => handleClick(r, c)}
                                />
                            ))
                        )}
                    </g>
                </svg>
            </div>

            <GameControls
                canUndo={history.canUndo}
                canRedo={history.canRedo}
                isInMockMode={history.isInMockMode}
                onUndo={() => { clearSelection(); history.undo(); }}
                onRedo={() => { clearSelection(); history.redo(); }}
                onEnterMock={history.enterMockMode}
                onExitMock={() => { clearSelection(); history.exitMockMode(); }}
                onNewGame={() => { clearSelection(); history.reset(XQ.createInitialState()); }}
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
