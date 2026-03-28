'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { useGameHistory } from '@/lib/useGameHistory';
import * as Go from '@/lib/games/go';
import GameControls from '@/components/GameControls';
import GameInstructions from '@/components/GameInstructions';
import { useI18n } from '@/lib/I18nContext';
import { useOnlineGame } from '@/lib/useOnlineGame';

const CELL = 28;
const PAD = 18;

export default function GoGame() {
    const [boardSize, setBoardSize] = useState(19);
    const history = useGameHistory(Go.createInitialState(boardSize));
    const state = history.currentState;
    const { t, locale } = useI18n();
    const online = useOnlineGame();

    const BOARD_PX = CELL * (state.boardSize - 1) + 2 * PAD;
    const starPoints = useMemo(() => Go.getStarPoints(state.boardSize), [state.boardSize]);

    const handleClick = useCallback((row: number, col: number) => {
        if (state.gameOver) return;
        if (online?.isOnline && !online.isMyTurn) return;
        const result = Go.makeMove(state, { row, col });
        if (result) {
            const desc = Go.getMoveDescription({ row, col }, state.currentPlayer, false);
            history.push(result, desc);
            if (online && (result.currentPlayer !== state.currentPlayer || result.gameOver)) {
                online.sendMove(result, desc);
            }
        }
    }, [state, history, online]);

    const handlePass = useCallback(() => {
        if (state.gameOver) return;
        if (online?.isOnline && !online.isMyTurn) return;
        const desc = Go.getMoveDescription(null, state.currentPlayer, true);
        const result = Go.pass(state);
        history.push(result, desc);
        if (online && (result.currentPlayer !== state.currentPlayer || result.gameOver)) {
            online.sendMove(result, desc);
        }
    }, [state, history, online]);

    const handleSizeChange = useCallback((size: number) => {
        setBoardSize(size);
        history.reset(Go.createInitialState(size));
    }, [history]);

    // Receive opponent moves
    useEffect(() => {
        if (!online?.latestOpponentState) return;
        const { gameState, notation } = online.latestOpponentState;
        history.push(gameState as typeof state, notation);
        online.ackOpponentState();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [online?.latestOpponentState]);

    const komi = 6.5;
    const bName = locale === 'zh' ? '● 黑方' : '● Black';
    const wName = locale === 'zh' ? '○ 白方' : '○ White';
    const cur = state.currentPlayer === 'black' ? bName : wName;

    let statusText: string;
    if (state.gameOver) {
        const bScore = state.territory!.black + state.captures.black;
        const wScore = state.territory!.white + state.captures.white + komi;
        const winnerLabel = state.winner === 'black' ? bName : wName;
        statusText = t('goGameOver', String(bScore), String(wScore), winnerLabel);
    } else {
        statusText = t('turn', cur);
    }

    return (
        <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start justify-center p-4 h-[calc(100vh-56px)] overflow-hidden">
            <GameInstructions title={locale === 'zh' ? '围棋 — 玩法说明' : 'Go (围棋) — How to Play'}>
                {locale === 'zh' ? (<>
                    <p><strong>围棋</strong>是世界上最古老的棋类游戏之一。</p>
                    <p><strong>规则：</strong></p>
                    <ul className="list-disc list-inside ml-2">
                        <li>黑方先行，双方轮流在交叉点放置棋子。</li>
                        <li>没有气（相邻空点）的棋子被提走。</li>
                        <li><strong>劫争：</strong>不能立即反提刚被提的单子。</li>
                        <li>无棋可下或不想下时可以弃权。</li>
                    </ul>
                    <p><strong>终局：</strong>双方连续弃权结束。目数+提子数决定胜负（白方贴6.5目）。</p>
                    <p>可选棋盘大小：9×9（入门）、13×13、19×19（标准）。</p>
                </>) : (<>
                    <p><strong>Go</strong> is one of the oldest board games in the world. Players place stones on intersections of a grid.</p>
                    <p><strong>Rules:</strong></p>
                    <ul className="list-disc list-inside ml-2">
                        <li>Black places first, then players alternate.</li>
                        <li>Stones with no liberties (empty adjacent points) are captured and removed.</li>
                        <li><strong>Ko rule:</strong> You cannot immediately recapture a single stone that was just captured.</li>
                        <li>Pass your turn if you have no move or choose not to play.</li>
                    </ul>
                    <p><strong>Game end:</strong> Two consecutive passes end the game. Territory + captures determine the winner (White gets 6.5 komi).</p>
                    <p>Choose board size: 9×9 (beginner), 13×13, or 19×19 (standard).</p>
                </>)}
            </GameInstructions>

            {/* Board */}
            <div className="flex-1 flex flex-col items-center gap-2 min-h-0 min-w-0 w-full lg:self-stretch">
                {/* Board size selector */}
                <div className="flex gap-2 text-sm">
                    {[9, 13, 19].map(size => (
                        <button
                            key={size}
                            onClick={() => handleSizeChange(size)}
                            className={`px-3 py-1 rounded-lg font-medium transition-colors ${state.boardSize === size
                                ? 'bg-indigo-600 text-white'
                                : 'bg-th-btn text-th-text2 hover:bg-th-btn-h'
                                }`}
                        >
                            {size}×{size}
                        </button>
                    ))}
                </div>

                {/* Capture count */}
                <div className="flex gap-4 text-sm">
                    <span>{`● ${t('captures')}: ${state.captures.black}`}</span>
                    <span>{`○ ${t('captures')}: ${state.captures.white}`}</span>
                </div>

                <svg
                    viewBox={`0 0 ${BOARD_PX} ${BOARD_PX}`}
                    className="w-full flex-1 min-h-0"
                    style={{ touchAction: 'none' }}
                >
                    {/* Background */}
                    <rect width={BOARD_PX} height={BOARD_PX} rx="4" fill="#DEB887" />

                    {/* Grid lines */}
                    {Array.from({ length: state.boardSize }).map((_, i) => (
                        <g key={i}>
                            <line
                                x1={PAD} y1={PAD + i * CELL}
                                x2={PAD + (state.boardSize - 1) * CELL} y2={PAD + i * CELL}
                                stroke="#5D4037" strokeWidth="0.5"
                            />
                            <line
                                x1={PAD + i * CELL} y1={PAD}
                                x2={PAD + i * CELL} y2={PAD + (state.boardSize - 1) * CELL}
                                stroke="#5D4037" strokeWidth="0.5"
                            />
                        </g>
                    ))}

                    {/* Star points */}
                    {starPoints.map(p => (
                        <circle
                            key={`star-${p.row}-${p.col}`}
                            cx={PAD + p.col * CELL} cy={PAD + p.row * CELL}
                            r={2.5} fill="#5D4037"
                        />
                    ))}

                    {/* Stones */}
                    {state.board.map((row, r) =>
                        row.map((cell, c) => {
                            if (!cell) return null;
                            const isLast = state.lastMove?.row === r && state.lastMove?.col === c;
                            return (
                                <g key={`s-${r}-${c}`}>
                                    {/* Shadow */}
                                    <circle
                                        cx={PAD + c * CELL + 1} cy={PAD + r * CELL + 1}
                                        r={CELL * 0.44} fill="rgba(0,0,0,0.15)"
                                    />
                                    <circle
                                        cx={PAD + c * CELL} cy={PAD + r * CELL}
                                        r={CELL * 0.44}
                                        fill={cell === 'black' ? '#1a1a1a' : '#f0f0f0'}
                                        stroke={cell === 'black' ? '#000' : '#aaa'}
                                        strokeWidth="0.5"
                                    />
                                    {/* Shine effect for black stones */}
                                    {cell === 'black' && (
                                        <circle cx={PAD + c * CELL - 2} cy={PAD + r * CELL - 2} r={3} fill="rgba(255,255,255,0.12)" />
                                    )}
                                    {/* Last move marker */}
                                    {isLast && (
                                        <circle
                                            cx={PAD + c * CELL} cy={PAD + r * CELL}
                                            r={3} fill={cell === 'black' ? '#fff' : '#333'} opacity={0.7}
                                        />
                                    )}
                                </g>
                            );
                        })
                    )}

                    {/* Territory markers (when game is over) */}
                    {state.gameOver && state.territory && state.board.map((row, r) =>
                        row.map((cell, c) => {
                            if (cell !== null) return null;
                            // Determine territory ownership by checking neighbors
                            const neighbors: Go.GoPlayer[] = [];
                            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                                const nr = r + dr, nc = c + dc;
                                if (nr >= 0 && nr < state.boardSize && nc >= 0 && nc < state.boardSize && state.board[nr][nc]) {
                                    neighbors.push(state.board[nr][nc]!);
                                }
                            }
                            // Simple heuristic - use the territory calc result
                            return null; // Territory is calculated in the score, visual markers are optional
                        })
                    )}

                    {/* Clickable areas */}
                    {state.board.map((row, r) =>
                        row.map((_, c) => (
                            <rect
                                key={`click-${r}-${c}`}
                                x={PAD + c * CELL - CELL / 2}
                                y={PAD + r * CELL - CELL / 2}
                                width={CELL} height={CELL}
                                fill="transparent"
                                className={!state.board[r][c] && !state.gameOver ? 'cursor-pointer' : ''}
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
                onUndo={history.undo}
                onRedo={history.redo}
                onEnterMock={history.enterMockMode}
                onExitMock={history.exitMockMode}
                onNewGame={() => history.reset(Go.createInitialState(state.boardSize))}
                statusText={statusText}
                moveHistory={history.movePath}
                currentMoveIndex={history.currentIndex}
                onGoToMove={history.goTo}
                isOnline={!!online}
                isMyTurn={online?.isMyTurn}
                onlineBanner={online ? (online.isMyTurn ? t('yourTurn') : t('opponentTurn')) : undefined}
            >
                {/* Pass button */}
                {!state.gameOver && (
                    <div className="flex justify-center px-3">
                        <button
                            onClick={handlePass}
                            className="px-4 py-2 bg-th-btn text-th-text rounded-lg text-sm font-medium hover:bg-th-btn-h transition-colors"
                        >
                            {t('pass')} {state.lastMoveWasPass && t('opponentPassed')}
                        </button>
                    </div>
                )}
            </GameControls>
        </div>
    );
}
