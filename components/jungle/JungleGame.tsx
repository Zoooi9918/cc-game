'use client';

import { useState, useCallback, useEffect } from 'react';
import { useGameHistory } from '@/lib/useGameHistory';
import * as Jungle from '@/lib/games/jungle';
import type { Position } from '@/lib/games/jungle';
import GameControls from '@/components/GameControls';
import GameInstructions from '@/components/GameInstructions';
import { useI18n } from '@/lib/I18nContext';
import { useOnlineGame } from '@/lib/useOnlineGame';

const ROWS = 9;
const COLS = 7;
const CELL = 56;
const PAD = 28;
const W = COLS * CELL + 2 * PAD;
const H = ROWS * CELL + 2 * PAD;

export default function JungleGame() {
    const history = useGameHistory(Jungle.createInitialState());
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
                const movingPiece = state.board[selected.row][selected.col]!;
                const desc = Jungle.getMoveDescription(movingPiece, selected, { row, col });
                const result = Jungle.makeMove(state, selected, { row, col });
                if (result) {
                    history.push(result, desc);
                    if (online) online.sendMove(result, desc);
                    clearSelection();
                    return;
                }
            }
            if (piece && piece.owner === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(Jungle.getValidMoves(state, { row, col }));
                return;
            }
            clearSelection();
        } else {
            if (piece && piece.owner === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(Jungle.getValidMoves(state, { row, col }));
            }
        }
    }, [state, selected, validMoves, history, clearSelection, online]);

    const isTarget = (r: number, c: number) => validMoves.some(m => m.row === r && m.col === c);

    // Receive opponent moves
    useEffect(() => {
        if (!online?.latestOpponentState) return;
        const { gameState, notation } = online.latestOpponentState;
        history.push(gameState as typeof state, notation);
        online.ackOpponentState();
        clearSelection();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [online?.latestOpponentState]);

    const getCellBg = (r: number, c: number): string => {
        const cellType = Jungle.getCellType(r, c);
        switch (cellType) {
            case 'water': return '#1E40AF';
            case 'trap-red': return '#7F1D1D';
            case 'trap-blue': return '#1E3A5F';
            case 'den-red': return '#991B1B';
            case 'den-blue': return '#1E40AF';
            default: return (r + c) % 2 === 0 ? '#4A7C59' : '#3D6B4E';
        }
    };

    const rName = locale === 'zh' ? '🔴 红方' : '🔴 Red';
    const blName = locale === 'zh' ? '🔵 蓝方' : '🔵 Blue';
    const cur = state.currentPlayer === 'red' ? rName : blName;
    const winner = state.winner === 'red' ? rName : blName;
    const statusText = state.winner
        ? t('wins', winner)
        : t('turn', cur);

    return (
        <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start justify-center p-4 h-[calc(100vh-56px)] overflow-hidden">
            <GameInstructions title={locale === 'zh' ? '斗兽棋 — 玩法说明' : 'Jungle (斗兽棋) — How to Play'}>
                {locale === 'zh' ? (
                    <>
                        <p><strong>斗兽棋</strong>在9×7的棋盘上进行，每方8只动物。</p>
                        <p><strong>动物等级（高→低）：</strong>🐘象 → 🦁狮 → 🐯虎 → 🐆豹 → 🐺狼 → 🐕狗 → 🐱猫 → 🐀鼠</p>
                        <p><strong>特殊规则：</strong>鼠（🐀）可以吃象（🐘），形成循环！</p>
                        <p><strong>移动：</strong>棋子每步走一格（上下左右）。大的吃小的。</p>
                        <p><strong>水域（蓝色）：</strong>只有鼠能进水。狮和虎可以跳过水域。</p>
                        <p><strong>陷阱：</strong>敌方棋子在你的陷阱中会失去战斗力，任何棋子都可以吃它。</p>
                        <p><strong>兽穴：</strong>将任何棋子移入敌方兽穴即获胜！</p>
                    </>
                ) : (
                    <>
                        <p><strong>Jungle Chess</strong> is a Chinese board game played on a 9×7 grid. Each player has 8 animals.</p>
                        <p><strong>Animal Hierarchy (high→low):</strong> 🐘Elephant → 🦁Lion → 🐯Tiger → 🐆Leopard → 🐺Wolf → 🐕Dog → 🐱Cat → 🐀Rat</p>
                        <p><strong>Special Rule:</strong> The Rat (🐀) can defeat the Elephant (🐘), completing the cycle!</p>
                        <p><strong>Movement:</strong> Pieces move 1 step orthogonally. Higher-rank animals capture lower-rank ones.</p>
                        <p><strong>Water (blue):</strong> Only the Rat can enter water. Lions and Tigers can jump over water.</p>
                        <p><strong>Traps:</strong> Enemy pieces in your traps lose all power and can be captured by anything.</p>
                        <p><strong>Den:</strong> Move any piece into the enemy&apos;s den to win!</p>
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
                        {/* Board cells */}
                        {Array.from({ length: ROWS }).flatMap((_, r) =>
                            Array.from({ length: COLS }).map((_, c) => {
                                const cellType = Jungle.getCellType(r, c);
                                return (
                                    <g key={`cell-${r}-${c}`}>
                                        <rect
                                            x={PAD + c * CELL} y={PAD + r * CELL}
                                            width={CELL} height={CELL}
                                            fill={getCellBg(r, c)}
                                            stroke="#2D5A3D" strokeWidth="1"
                                        />
                                        {/* Labels */}
                                        {cellType === 'water' && (
                                            <text x={PAD + c * CELL + CELL / 2} y={PAD + r * CELL + CELL / 2}
                                                textAnchor="middle" dominantBaseline="central"
                                                fontSize="10" fill="rgba(255,255,255,0.2)" fontWeight="bold"
                                                transform={rotated ? `rotate(180 ${PAD + c * CELL + CELL / 2} ${PAD + r * CELL + CELL / 2})` : undefined}>
                                                ～
                                            </text>
                                        )}
                                        {(cellType === 'trap-red' || cellType === 'trap-blue') && (
                                            <text x={PAD + c * CELL + CELL / 2} y={PAD + r * CELL + CELL / 2}
                                                textAnchor="middle" dominantBaseline="central"
                                                fontSize="10" fill="rgba(255,255,255,0.15)"
                                                transform={rotated ? `rotate(180 ${PAD + c * CELL + CELL / 2} ${PAD + r * CELL + CELL / 2})` : undefined}>
                                                陷
                                            </text>
                                        )}
                                        {(cellType === 'den-red' || cellType === 'den-blue') && (
                                            <text x={PAD + c * CELL + CELL / 2} y={PAD + r * CELL + CELL / 2}
                                                textAnchor="middle" dominantBaseline="central"
                                                fontSize="10" fill="rgba(255,255,255,0.15)"
                                                transform={rotated ? `rotate(180 ${PAD + c * CELL + CELL / 2} ${PAD + r * CELL + CELL / 2})` : undefined}>
                                                穴
                                            </text>
                                        )}
                                    </g>
                                );
                            })
                        )}

                        {/* Last move highlights */}
                        {state.lastMove && (
                            <>
                                <rect
                                    x={PAD + state.lastMove.from.col * CELL + 2}
                                    y={PAD + state.lastMove.from.row * CELL + 2}
                                    width={CELL - 4} height={CELL - 4}
                                    rx="4" fill="rgba(255,215,0,0.2)" stroke="#DAA520" strokeWidth="1"
                                />
                                <rect
                                    x={PAD + state.lastMove.to.col * CELL + 2}
                                    y={PAD + state.lastMove.to.row * CELL + 2}
                                    width={CELL - 4} height={CELL - 4}
                                    rx="4" fill="rgba(255,215,0,0.3)" stroke="#DAA520" strokeWidth="1.5"
                                />
                            </>
                        )}

                        {/* Valid move indicators */}
                        {validMoves.map(m => (
                            <g key={`vm-${m.row}-${m.col}`}>
                                {state.board[m.row][m.col] ? (
                                    <rect
                                        x={PAD + m.col * CELL + 3} y={PAD + m.row * CELL + 3}
                                        width={CELL - 6} height={CELL - 6}
                                        rx="4" fill="none" stroke="rgba(59,130,246,0.6)" strokeWidth="2.5"
                                    />
                                ) : (
                                    <circle
                                        cx={PAD + m.col * CELL + CELL / 2}
                                        cy={PAD + m.row * CELL + CELL / 2}
                                        r={7} fill="rgba(59,130,246,0.5)"
                                    />
                                )}
                            </g>
                        ))}

                        {/* Pieces */}
                        {state.board.map((row, r) =>
                            row.map((piece, c) => {
                                if (!piece) return null;
                                const isSel = selected?.row === r && selected?.col === c;
                                const cx = PAD + c * CELL + CELL / 2;
                                const cy = PAD + r * CELL + CELL / 2;

                                return (
                                    <g key={`p-${r}-${c}`}>
                                        {/* Shadow */}
                                        <circle cx={cx + 1} cy={cy + 2} r={CELL * 0.38} fill="rgba(0,0,0,0.3)" />
                                        {/* Piece background */}
                                        <circle
                                            cx={cx} cy={cy} r={CELL * 0.38}
                                            fill={piece.owner === 'red' ? '#FEE2E2' : '#DBEAFE'}
                                            stroke={isSel ? '#FFD700' : piece.owner === 'red' ? '#DC2626' : '#2563EB'}
                                            strokeWidth={isSel ? 3 : 2}
                                        />
                                        {/* Emoji */}
                                        <text
                                            x={cx} y={cy + 1}
                                            textAnchor="middle" dominantBaseline="central"
                                            fontSize="22"
                                            transform={rotated ? `rotate(180 ${cx} ${cy + 1})` : undefined}
                                        >
                                            {Jungle.ANIMAL_EMOJI[piece.animal]}
                                        </text>
                                        {/* Rank badge */}
                                        <circle cx={cx + CELL * 0.28} cy={cy - CELL * 0.28} r={8}
                                            fill={piece.owner === 'red' ? '#DC2626' : '#2563EB'} />
                                        <text
                                            x={cx + CELL * 0.28} y={cy - CELL * 0.28 + 1}
                                            textAnchor="middle" dominantBaseline="central"
                                            fontSize="9" fill="white" fontWeight="bold"
                                            transform={rotated ? `rotate(180 ${cx + CELL * 0.28} ${cy - CELL * 0.28 + 1})` : undefined}
                                        >
                                            {Jungle.getAnimalRank(piece.animal)}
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
                                    x={PAD + c * CELL} y={PAD + r * CELL}
                                    width={CELL} height={CELL}
                                    fill="transparent" className="cursor-pointer"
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
                onNewGame={() => { clearSelection(); history.reset(Jungle.createInitialState()); }}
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
