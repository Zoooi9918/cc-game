'use client';

import { useCallback, useEffect } from 'react';
import { useGameHistory } from '@/lib/useGameHistory';
import * as Gomoku from '@/lib/games/gomoku';
import GameControls from '@/components/GameControls';
import GameInstructions from '@/components/GameInstructions';
import { useI18n } from '@/lib/I18nContext';
import { useOnlineGame } from '@/lib/useOnlineGame';

const BOARD_SIZE = 15;
const CELL = 32;
const PAD = 20;
const BOARD_PX = CELL * (BOARD_SIZE - 1) + 2 * PAD;

export default function GomokuGame() {
    const history = useGameHistory(Gomoku.createInitialState(BOARD_SIZE));
    const state = history.currentState;
    const { t, locale } = useI18n();
    const online = useOnlineGame();

    const handleClick = useCallback((row: number, col: number) => {
        if (state.gameOver) return;
        if (online?.isOnline && !online.isMyTurn) return;
        const result = Gomoku.makeMove(state, { row, col });
        if (result) {
            const desc = Gomoku.getMoveDescription({ row, col }, state.currentPlayer);
            history.push(result, desc);
            if (online && (result.currentPlayer !== state.currentPlayer || result.gameOver)) {
                online.sendMove(result, desc);
            }
        }
    }, [state, history, online]);

    // Receive opponent moves
    useEffect(() => {
        if (!online?.latestOpponentState) return;
        const { gameState, notation } = online.latestOpponentState;
        history.push(gameState as typeof state, notation);
        online.ackOpponentState();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [online?.latestOpponentState]);

    const clearAndDo = useCallback((fn: () => void) => () => fn(), []);

    const bName = locale === 'zh' ? '● 黑方' : '● Black';
    const wName = locale === 'zh' ? '○ 白方' : '○ White';
    const cur = state.currentPlayer === 'black' ? bName : wName;
    const winner = state.winner === 'black' ? bName : wName;
    const statusText = state.winner
        ? t('wins', winner)
        : state.gameOver
            ? t('draw')
            : t('turn', cur);

    const isWinningCell = (r: number, c: number) =>
        state.winningCells?.some(p => p.row === r && p.col === c) ?? false;

    return (
        <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start justify-center p-4 h-[calc(100vh-56px)] overflow-hidden">
            <GameInstructions title={locale === 'zh' ? '五子棋 — 玩法说明' : 'Gomoku (五子棋) — How to Play'}>
                {locale === 'zh' ? (
                    <>
                        <p><strong>五子棋</strong>在15×15棋盘上进行。</p>
                        <p><strong>规则：</strong>双方轮流在空交叉点放置棋子。</p>
                        <p><strong>目标：</strong>率先在横、竖或斜方向连成五子获胜。</p>
                        <p>黑方先行。棋盘填满无胜者则为平局。</p>
                    </>
                ) : (
                    <>
                        <p><strong>Gomoku</strong> (Five in a Row) is played on a 15×15 board.</p>
                        <p><strong>Rules:</strong> Players take turns placing a stone (Black or White) on an empty intersection.</p>
                        <p><strong>Goal:</strong> Be the first to get exactly 5 stones in a row — horizontally, vertically, or diagonally.</p>
                        <p>Black always moves first. The game is a draw if the board fills up with no winner.</p>
                    </>
                )}
            </GameInstructions>

            {/* Board */}
            <div className="flex-1 flex items-center justify-center min-h-0 min-w-0 w-full lg:self-stretch">
                <svg
                    viewBox={`0 0 ${BOARD_PX} ${BOARD_PX}`}
                    className="w-full h-full"
                    style={{ touchAction: 'none' }}
                >
                    {/* Background */}
                    <rect width={BOARD_PX} height={BOARD_PX} rx="4" fill="#DEB887" />

                    {/* Grid lines */}
                    {Array.from({ length: BOARD_SIZE }).map((_, i) => (
                        <g key={i}>
                            <line
                                x1={PAD} y1={PAD + i * CELL}
                                x2={PAD + (BOARD_SIZE - 1) * CELL} y2={PAD + i * CELL}
                                stroke="#5D4037" strokeWidth="0.5"
                            />
                            <line
                                x1={PAD + i * CELL} y1={PAD}
                                x2={PAD + i * CELL} y2={PAD + (BOARD_SIZE - 1) * CELL}
                                stroke="#5D4037" strokeWidth="0.5"
                            />
                        </g>
                    ))}

                    {/* Star points */}
                    {[3, 7, 11].flatMap(r => [3, 7, 11].map(c => (
                        <circle
                            key={`star-${r}-${c}`}
                            cx={PAD + c * CELL} cy={PAD + r * CELL}
                            r={3} fill="#5D4037"
                        />
                    )))}

                    {/* Stones */}
                    {state.board.map((row, r) =>
                        row.map((cell, c) => {
                            if (!cell) return null;
                            const winning = isWinningCell(r, c);
                            const isLast = state.lastMove?.row === r && state.lastMove?.col === c;
                            return (
                                <g key={`stone-${r}-${c}`}>
                                    <circle
                                        cx={PAD + c * CELL} cy={PAD + r * CELL}
                                        r={CELL * 0.44}
                                        fill={cell === 'black' ? '#1a1a1a' : '#f5f5f5'}
                                        stroke={winning ? '#FFD700' : cell === 'black' ? '#000' : '#999'}
                                        strokeWidth={winning ? 2 : 0.5}
                                    />
                                    {cell === 'black' && (
                                        <circle cx={PAD + c * CELL - 3} cy={PAD + r * CELL - 3} r={4} fill="rgba(255,255,255,0.15)" />
                                    )}
                                    {isLast && (
                                        <circle
                                            cx={PAD + c * CELL} cy={PAD + r * CELL}
                                            r={4} fill={cell === 'black' ? '#fff' : '#333'}
                                            opacity={0.7}
                                        />
                                    )}
                                </g>
                            );
                        })
                    )}

                    {/* Clickable areas */}
                    {state.board.map((row, r) =>
                        row.map((cell, c) => (
                            <rect
                                key={`click-${r}-${c}`}
                                x={PAD + c * CELL - CELL / 2}
                                y={PAD + r * CELL - CELL / 2}
                                width={CELL} height={CELL}
                                fill="transparent"
                                className={!cell && !state.gameOver ? 'cursor-pointer' : ''}
                                onClick={() => handleClick(r, c)}
                            />
                        ))
                    )}
                </svg>
            </div>

            {/* Controls */}
            <GameControls
                canUndo={history.canUndo}
                canRedo={history.canRedo}
                isInMockMode={history.isInMockMode}
                onUndo={clearAndDo(history.undo)}
                onRedo={clearAndDo(history.redo)}
                onEnterMock={history.enterMockMode}
                onExitMock={history.exitMockMode}
                onNewGame={() => history.reset(Gomoku.createInitialState(BOARD_SIZE))}
                statusText={statusText}
                moveHistory={history.movePath}
                currentMoveIndex={history.currentIndex}
                onGoToMove={history.goTo}
                isOnline={!!online}
                isMyTurn={online?.isMyTurn}
                onlineBanner={online ? (online.isMyTurn ? t('yourTurn') : t('opponentTurn')) : undefined}
            />
        </div>
    );
}
