'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { useGameHistory } from '@/lib/useGameHistory';
import * as CC from '@/lib/games/chineseCheckers';
import type { Position } from '@/lib/games/chineseCheckers';
import GameControls from '@/components/GameControls';
import GameInstructions from '@/components/GameInstructions';
import { useI18n } from '@/lib/I18nContext';
import { useOnlineGame } from '@/lib/useOnlineGame';

const CELL = 28;

export default function ChineseCheckersGame() {
    const history = useGameHistory(CC.createInitialState());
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
                const desc = CC.getMoveDescription(selected, { row, col }, state.currentPlayer);
                const result = CC.makeMove(state, selected, { row, col });
                if (result) {
                    history.push(result, desc);
                    if (online && (result.currentPlayer !== state.currentPlayer || result.gameOver)) {
                        online.sendMove(result, desc);
                    }
                    clearSelection();
                    return;
                }
            }
            if (piece && piece === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(CC.getValidMoves(state, { row, col }));
                return;
            }
            clearSelection();
        } else {
            if (piece && piece === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(CC.getValidMoves(state, { row, col }));
            }
        }
    }, [state, selected, validMoves, history, clearSelection, online]);

    // Receive opponent moves
    useEffect(() => {
        if (!online?.latestOpponentState) return;
        const { gameState, notation } = online.latestOpponentState;
        history.push(gameState as typeof state, notation);
        online.ackOpponentState();
        clearSelection();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [online?.latestOpponentState]);

    // Build valid positions list for rendering
    const validPositions = useMemo(() => {
        const positions: { row: number; col: number }[] = [];
        for (let r = 0; r < 17; r++) {
            for (let c = 0; c < 25; c++) {
                if (CC.isValidCell(r, c)) positions.push({ row: r, col: c });
            }
        }
        return positions;
    }, []);

    // SVG dimensions
    const svgW = 25 * CELL / 2 + CELL;
    const svgH = 17 * CELL + CELL;
    const PAD = CELL;

    const getX = (c: number) => PAD + c * CELL / 2;
    const getY = (r: number) => PAD + r * CELL;

    const isTarget = (r: number, c: number) => validMoves.some(m => m.row === r && m.col === c);

    const rName = locale === 'zh' ? '🔴 红方' : '🔴 Red';
    const blName = locale === 'zh' ? '🔵 蓝方' : '🔵 Blue';
    const cur = state.currentPlayer === 'red' ? rName : blName;
    const winner = state.winner === 'red' ? rName : blName;
    const statusText = state.winner
        ? t('wins', winner)
        : t('turn', cur);

    const getColor = (player: string) => {
        switch (player) {
            case 'red': return '#EF4444';
            case 'blue': return '#3B82F6';
            default: return '#888';
        }
    };

    return (
        <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start justify-center p-4 h-[calc(100vh-56px)] overflow-hidden">
            <GameInstructions title={locale === 'zh' ? '跳棋 — 玩法说明' : 'Chinese Checkers (跳棋) — How to Play'}>
                {locale === 'zh' ? (<>
                    <p><strong>跳棋</strong>是双人在星形棋盘上的策略游戏（红方 vs 蓝方）。</p>
                    <p><strong>目标：</strong>将己方10枚棋子从起始三角区移到对面三角区。</p>
                    <p><strong>走法：</strong>每回合移动一枚棋子：</p>
                    <ul className="list-disc list-inside ml-2">
                        <li><strong>步移：</strong>移到相邻空位。</li>
                        <li><strong>跳跃：</strong>越过相邻棋子到其后方空位。一回合可连续跳跃。</li>
                    </ul>
                    <p>不能吃子。先填满对面三角区的玩家获胜！</p>
                </>) : (<>
                    <p><strong>Chinese Checkers</strong> is a strategy game for 2 players (Red vs Blue) on a star-shaped board.</p>
                    <p><strong>Goal:</strong> Move all 10 of your pieces from your starting triangle to the opposite triangle.</p>
                    <p><strong>Movement:</strong> Each turn you can move one piece:</p>
                    <ul className="list-disc list-inside ml-2">
                        <li><strong>Step:</strong> Move to any adjacent empty space.</li>
                        <li><strong>Hop:</strong> Jump over an adjacent piece to the empty space beyond it. You can chain multiple hops in one turn.</li>
                    </ul>
                    <p>You cannot capture pieces. The first player to fill the opposite triangle wins!</p>
                </>)}
            </GameInstructions>

            <div className="flex-1 flex items-center justify-center min-h-0 min-w-0 w-full lg:self-stretch">
                <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="w-full h-full"
                    style={{ touchAction: 'none' }}
                >
                    <g transform={rotated ? `rotate(180 ${svgW / 2} ${svgH / 2})` : undefined}>
                        {/* Background */}
                        <rect width={svgW} height={svgH} rx="8" fill="#1a2332" />

                        {/* Connection lines */}
                        {validPositions.map(pos => {
                            const dirs: [number, number][] = [[-1, 1], [0, 2], [1, 1]];
                            return dirs.map(([dr, dc]) => {
                                const nr = pos.row + dr, nc = pos.col + dc;
                                if (CC.isValidCell(nr, nc)) {
                                    return (
                                        <line key={`line-${pos.row}-${pos.col}-${nr}-${nc}`}
                                            x1={getX(pos.col)} y1={getY(pos.row)}
                                            x2={getX(nc)} y2={getY(nr)}
                                            stroke="#334155" strokeWidth="1"
                                        />
                                    );
                                }
                                return null;
                            });
                        })}

                        {/* Valid move indicators */}
                        {validMoves.map(m => (
                            <circle key={`vm-${m.row}-${m.col}`}
                                cx={getX(m.col)} cy={getY(m.row)}
                                r={state.board[m.row][m.col] ? CELL * 0.38 : 5}
                                fill={state.board[m.row][m.col] ? 'none' : 'rgba(34,197,94,0.5)'}
                                stroke={state.board[m.row][m.col] ? 'rgba(34,197,94,0.6)' : 'none'}
                                strokeWidth="2"
                            />
                        ))}

                        {/* Positions and pieces */}
                        {validPositions.map(pos => {
                            const piece = state.board[pos.row][pos.col];
                            const isSel = selected?.row === pos.row && selected?.col === pos.col;
                            const cx = getX(pos.col);
                            const cy = getY(pos.row);
                            const isLast = state.lastMove && (
                                (state.lastMove.from.row === pos.row && state.lastMove.from.col === pos.col) ||
                                (state.lastMove.to.row === pos.row && state.lastMove.to.col === pos.col)
                            );

                            return (
                                <g key={`pos-${pos.row}-${pos.col}`}>
                                    {/* Empty position dot */}
                                    {!piece && (
                                        <circle cx={cx} cy={cy} r={3} fill="#475569" />
                                    )}
                                    {/* Piece */}
                                    {piece && (
                                        <>
                                            <circle cx={cx} cy={cy + 1} r={CELL * 0.35} fill="rgba(0,0,0,0.3)" />
                                            <circle
                                                cx={cx} cy={cy}
                                                r={CELL * 0.35}
                                                fill={getColor(piece)}
                                                stroke={isSel ? '#FFD700' : isLast ? '#FFA500' : 'rgba(255,255,255,0.2)'}
                                                strokeWidth={isSel ? 2.5 : isLast ? 2 : 0.5}
                                            />
                                            <circle cx={cx - 2} cy={cy - 2} r={CELL * 0.12} fill="rgba(255,255,255,0.2)" />
                                        </>
                                    )}
                                    {/* Clickable area */}
                                    <circle
                                        cx={cx} cy={cy} r={CELL * 0.45}
                                        fill="transparent" className="cursor-pointer"
                                        onClick={() => handleClick(pos.row, pos.col)}
                                    />
                                </g>
                            );
                        })}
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
                onNewGame={() => { clearSelection(); history.reset(CC.createInitialState()); }}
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
