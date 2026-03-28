'use client';

import { useState, useCallback, useEffect } from 'react';
import { useGameHistory } from '@/lib/useGameHistory';
import * as Morris from '@/lib/games/morris';
import GameControls from '@/components/GameControls';
import GameInstructions from '@/components/GameInstructions';
import { useI18n } from '@/lib/I18nContext';
import { useOnlineGame } from '@/lib/useOnlineGame';

const GRID = 7;
const CELL = 64;
const PAD = 40;
const SVG_SIZE = GRID * CELL + 2 * PAD - CELL;

function posToXY(pos: number): { x: number; y: number } {
    const [col, row] = Morris.POSITION_COORDS[pos];
    return { x: PAD + col * CELL, y: PAD + row * CELL };
}

export default function MorrisGame() {
    const history = useGameHistory(Morris.createInitialState());
    const state = history.currentState;
    const { t, locale } = useI18n();
    const [selected, setSelected] = useState<number | null>(null);
    const [validMoves, setValidMoves] = useState<number[]>([]);
    const online = useOnlineGame();

    const clearSelection = useCallback(() => {
        setSelected(null);
        setValidMoves([]);
    }, []);

    const handleClick = useCallback((pos: number) => {
        if (state.gameOver) return;
        if (online?.isOnline && !online.isMyTurn) return;
        const phase = state.phase[state.currentPlayer];

        // Mill formed - need to remove opponent piece
        if (state.millFormed) {
            const removable = Morris.getRemovablePositions(state);
            if (removable.includes(pos)) {
                const result = Morris.removePiece(state, pos);
                if (result) {
                    const desc = Morris.getMoveDescription(pos, state.currentPlayer, 'remove');
                    history.push(result, desc);
                    if (online && !result.millFormed) online.sendMove(result, desc);
                    clearSelection();
                }
            }
            return;
        }

        // Placing phase
        if (phase === 'placing') {
            if (state.board[pos] === null) {
                const result = Morris.placePiece(state, pos);
                if (result) {
                    const desc = Morris.getMoveDescription(pos, state.currentPlayer, 'place');
                    history.push(result, desc);
                    if (online && !result.millFormed) online.sendMove(result, desc);
                    clearSelection();
                }
            }
            return;
        }

        // Moving/Flying phase
        if (selected !== null) {
            if (validMoves.includes(pos)) {
                const result = Morris.movePiece(state, selected, pos);
                if (result) {
                    const desc = Morris.getMoveDescription(pos, state.currentPlayer, 'move');
                    history.push(result, desc);
                    if (online && !result.millFormed) online.sendMove(result, desc);
                    clearSelection();
                    return;
                }
            }
            if (state.board[pos] === state.currentPlayer) {
                const moves = Morris.getValidMoves(state, pos);
                setSelected(pos);
                setValidMoves(moves);
                return;
            }
            clearSelection();
        } else {
            if (state.board[pos] === state.currentPlayer) {
                const moves = Morris.getValidMoves(state, pos);
                setSelected(pos);
                setValidMoves(moves);
            }
        }
    }, [state, selected, validMoves, history, clearSelection, online]);

    const removable = state.millFormed ? Morris.getRemovablePositions(state) : [];

    // Receive opponent moves
    useEffect(() => {
        if (!online?.latestOpponentState) return;
        const { gameState, notation } = online.latestOpponentState;
        history.push(gameState as typeof state, notation);
        online.ackOpponentState();
        clearSelection();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [online?.latestOpponentState]);

    const wName = locale === 'zh' ? '⚪ 白方' : '⚪ White';
    const bName = locale === 'zh' ? '⚫ 黑方' : '⚫ Black';
    const cur = state.currentPlayer === 'white' ? wName : bName;
    const winner = state.winner === 'white' ? wName : bName;

    const statusText = state.gameOver
        ? t('wins', winner)
        : state.millFormed
            ? t('formedMill', cur)
            : state.phase[state.currentPlayer] === 'placing'
                ? `${t('turn', cur)} — ${t('place')} (${state.piecesInHand[state.currentPlayer]} ${t('left')})`
                : state.phase[state.currentPlayer] === 'flying'
                    ? `${t('turn', cur)} — ${t('flying')}`
                    : `${t('turn', cur)} — ${t('move')}`;

    return (
        <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start justify-center p-4 h-[calc(100vh-56px)] overflow-hidden">
            <GameInstructions title={locale === 'zh' ? '直棋 — 玩法说明' : "Nine Men's Morris (直棋) — How to Play"}>
                {locale === 'zh' ? (
                    <>
                        <p><strong>直棋</strong>是古老的策略游戏，每方9枚棋子。</p>
                        <p><strong>第一阶段 — 放置：</strong>轮流在空交叉点放置棋子。</p>
                        <p><strong>第二阶段 — 移动：</strong>棋子放完后，每回合移动一枚到相邻位置。</p>
                        <p><strong>第三阶段 — 飞行：</strong>只剩3枚时，可移到任意空位。</p>
                        <p><strong>三连：</strong>形成三子一线可移除对方一枚棋子。在三连中的棋子只有在没有其他可移除棋子时才能被移除。</p>
                        <p><strong>胜利：</strong>将对方减少到2枚，或堵死对方所有走法。</p>
                    </>
                ) : (
                    <>
                        <p><strong>Nine Men&apos;s Morris</strong> is an ancient strategy game. Each player has 9 pieces.</p>
                        <p><strong>Phase 1 — Placing:</strong> Take turns placing pieces on any empty intersection.</p>
                        <p><strong>Phase 2 — Moving:</strong> Once all pieces are placed, move one piece per turn to an adjacent connected position.</p>
                        <p><strong>Phase 3 — Flying:</strong> When you&apos;re down to 3 pieces, you can move to <em>any</em> empty position.</p>
                        <p><strong>Mills:</strong> Form a line of 3 pieces (a &quot;mill&quot;) to remove one opponent piece. Pieces in a mill can only be removed if no other pieces are available.</p>
                        <p><strong>Win:</strong> Reduce your opponent to 2 pieces, or block all their moves.</p>
                    </>
                )}
            </GameInstructions>

            <div className="flex-1 flex items-center justify-center min-h-0 min-w-0 w-full lg:self-stretch">
                <svg
                    viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                    className="w-full h-full"
                    style={{ touchAction: 'none' }}
                >
                    {/* Background */}
                    <rect width={SVG_SIZE} height={SVG_SIZE} rx="8" fill="#2D1B0E" />

                    {/* Board lines */}
                    {Morris.LINES.map(([a, b], i) => {
                        const pa = posToXY(a), pb = posToXY(b);
                        return (
                            <line key={`line-${i}`}
                                x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y}
                                stroke="#8B6914" strokeWidth="2.5"
                            />
                        );
                    })}

                    {/* Valid move targets */}
                    {validMoves.map(pos => {
                        const { x, y } = posToXY(pos);
                        return (
                            <circle key={`vm-${pos}`}
                                cx={x} cy={y} r={8}
                                fill="rgba(34,197,94,0.6)"
                            />
                        );
                    })}

                    {/* Removable highlights */}
                    {removable.map(pos => {
                        const { x, y } = posToXY(pos);
                        return (
                            <circle key={`rm-${pos}`}
                                cx={x} cy={y} r={22}
                                fill="none" stroke="#EF4444" strokeWidth="2.5" strokeDasharray="4,3"
                            />
                        );
                    })}

                    {/* Positions and pieces */}
                    {Array.from({ length: 24 }).map((_, pos) => {
                        const { x, y } = posToXY(pos);
                        const piece = state.board[pos];
                        const isSel = selected === pos;
                        const isLast = state.lastMove === pos;

                        return (
                            <g key={`pos-${pos}`}>
                                {/* Empty position */}
                                {!piece && (
                                    <circle cx={x} cy={y} r={6} fill="#8B6914" />
                                )}
                                {/* Piece */}
                                {piece && (
                                    <>
                                        <circle cx={x} cy={y + 1.5} r={18} fill="rgba(0,0,0,0.3)" />
                                        <circle
                                            cx={x} cy={y} r={18}
                                            fill={piece === 'white' ? '#F0F0F0' : '#2a2a2a'}
                                            stroke={isSel ? '#3B82F6' : isLast ? '#FFD700' : piece === 'white' ? '#ccc' : '#555'}
                                            strokeWidth={isSel ? 3 : isLast ? 2.5 : 1.5}
                                        />
                                        {piece === 'white' && (
                                            <circle cx={x - 4} cy={y - 4} r={5} fill="rgba(255,255,255,0.3)" />
                                        )}
                                    </>
                                )}
                                {/* Clickable area */}
                                <circle
                                    cx={x} cy={y} r={24}
                                    fill="transparent" className="cursor-pointer"
                                    onClick={() => handleClick(pos)}
                                />
                            </g>
                        );
                    })}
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
                onNewGame={() => { clearSelection(); history.reset(Morris.createInitialState()); }}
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
