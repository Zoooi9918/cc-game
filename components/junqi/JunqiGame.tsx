'use client';

import { useState, useCallback, useEffect } from 'react';
import { useGameHistory } from '@/lib/useGameHistory';
import * as Junqi from '@/lib/games/junqi';
import type { Position } from '@/lib/games/junqi';
import GameControls from '@/components/GameControls';
import GameInstructions from '@/components/GameInstructions';
import { useI18n } from '@/lib/I18nContext';
import { useOnlineGame } from '@/lib/useOnlineGame';

const ROWS = 12;
const COLS = 5;
const CELL = 56;
const PAD = 28;
const W = COLS * CELL + 2 * PAD;
const H = ROWS * CELL + 2 * PAD;

export default function JunqiGame() {
    const history = useGameHistory(Junqi.createInitialState());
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
                const result = Junqi.makeMove(state, selected, { row, col });
                if (result) {
                    const desc = Junqi.getMoveDescription(movingPiece, { row, col }, result.message);
                    history.push(result, desc);
                    if (online) online.sendMove(result, desc);
                    clearSelection();
                    return;
                }
            }
            if (piece && piece.owner === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(Junqi.getValidMoves(state, { row, col }));
                return;
            }
            clearSelection();
        } else {
            if (piece && piece.owner === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(Junqi.getValidMoves(state, { row, col }));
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

    const getCellStyle = (r: number, c: number): { fill: string; strokeDash?: string } => {
        const ct = Junqi.getCellType(r, c);
        switch (ct) {
            case 'camp': return { fill: '#1E3A5F' };
            case 'hq': return { fill: '#4C1D95' };
            case 'railroad': return { fill: '#374151' };
            default: return { fill: '#1F2937' };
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
            <GameInstructions title={locale === 'zh' ? '军棋 — 玩法说明' : 'Army Chess (军棋) — How to Play'}>
                {locale === 'zh' ? (<>
                    <p><strong>军棋</strong>是中国策略游戏，此为简化的双人明棋版本。</p>
                    <p><strong>军衔（高→低）：</strong>司令(9) → 军长(8) → 师长(7) → 旅长(6) → 团长(5) → 营长(4) → 工兵(3)</p>
                    <p><strong>战斗：</strong>大吃小，同级同归于尽。</p>
                    <p><strong>特殊棋子：</strong></p>
                    <ul className="list-disc list-inside ml-2">
                        <li><strong>炸弹：</strong>与任何攻击它的棋子同归于尽。</li>
                        <li><strong>地雷：</strong>不能移动。除工兵外，其他棋子碰到都会被消灭。</li>
                        <li><strong>工兵：</strong>可以排雷。可以沿铁路线自由移动。</li>
                        <li><strong>军旗：</strong>不能移动。吃掉对方军旗即获胜！</li>
                    </ul>
                    <p><strong>铁路：</strong>铁路上的棋子可以沿铁路直线移动多格。</p>
                    <p><strong>行营（蓝色）：</strong>安全区 — 行营中的棋子不能被攻击。</p>
                    <p><strong>大本营（紫色）：</strong>军旗和地雷的起始位置，不能移动。</p>
                </>) : (<>
                    <p><strong>Army Chess</strong> is a Chinese strategy game. This is a simplified 2-player revealed version.</p>
                    <p><strong>Ranks (high→low):</strong> 司令(9) → 军长(8) → 师长(7) → 旅长(6) → 团长(5) → 营长(4) → 工兵(3)</p>
                    <p><strong>Combat:</strong> Higher rank captures lower rank. Equal ranks destroy each other.</p>
                    <p><strong>Special pieces:</strong></p>
                    <ul className="list-disc list-inside ml-2">
                        <li><strong>炸弹 (Bomb):</strong> Destroys any piece that attacks it, and is destroyed too.</li>
                        <li><strong>地雷 (Landmine):</strong> Cannot move. Destroys any attacker except Engineer. Cannot be moved over.</li>
                        <li><strong>工兵 (Engineer):</strong> Can defuse landmines. Can travel along railroad lines freely.</li>
                        <li><strong>军旗 (Flag):</strong> Cannot move. Capturing the enemy flag wins the game!</li>
                    </ul>
                    <p><strong>Railroads:</strong> Pieces on railroads can move multiple steps along the rail in a straight line.</p>
                    <p><strong>Camps (blue):</strong> Safe zones — pieces in camps cannot be attacked.</p>
                    <p><strong>Headquarters (purple):</strong> Flag and landmines start here and cannot move.</p>
                </>)}
            </GameInstructions>

            <div className="flex-1 flex items-center justify-center min-h-0 min-w-0 w-full lg:self-stretch">
                <svg
                    viewBox={`0 0 ${W} ${H}`}
                    className="w-full h-full"
                    style={{ touchAction: 'none' }}
                >
                    <g transform={rotated ? `rotate(180 ${W / 2} ${H / 2})` : undefined}>
                        {/* Background */}
                        <rect width={W} height={H} rx="8" fill="#111827" />

                        {/* Railroad lines */}
                        {/* Horizontal railroads */}
                        {[1, 5, 6, 10].map(r => (
                            <line key={`hr-${r}`}
                                x1={PAD + CELL / 2} y1={PAD + r * CELL + CELL / 2}
                                x2={PAD + (COLS - 1) * CELL + CELL / 2} y2={PAD + r * CELL + CELL / 2}
                                stroke="#F59E0B" strokeWidth="3" opacity="0.3"
                            />
                        ))}
                        {/* Vertical railroads */}
                        {[0, 2, 4].map(c => (
                            <line key={`vr-${c}`}
                                x1={PAD + c * CELL + CELL / 2} y1={PAD + 1 * CELL + CELL / 2}
                                x2={PAD + c * CELL + CELL / 2} y2={PAD + 10 * CELL + CELL / 2}
                                stroke="#F59E0B" strokeWidth="3" opacity="0.3"
                            />
                        ))}

                        {/* Divider line between sides */}
                        <line
                            x1={PAD} y1={PAD + 5.5 * CELL + CELL / 2}
                            x2={PAD + COLS * CELL} y2={PAD + 5.5 * CELL + CELL / 2}
                            stroke="#6B7280" strokeWidth="2" strokeDasharray="8,4"
                        />

                        {/* Board cells */}
                        {Array.from({ length: ROWS }).flatMap((_, r) =>
                            Array.from({ length: COLS }).map((_, c) => {
                                const style = getCellStyle(r, c);
                                return (
                                    <rect key={`cell-${r}-${c}`}
                                        x={PAD + c * CELL + 3} y={PAD + r * CELL + 3}
                                        width={CELL - 6} height={CELL - 6}
                                        rx="6" fill={style.fill}
                                        stroke="#4B5563" strokeWidth="1"
                                    />
                                );
                            })
                        )}

                        {/* Cell type labels */}
                        {Array.from({ length: ROWS }).flatMap((_, r) =>
                            Array.from({ length: COLS }).map((_, c) => {
                                const ct = Junqi.getCellType(r, c);
                                if (ct === 'camp') return (
                                    <text key={`lbl-${r}-${c}`}
                                        x={PAD + c * CELL + CELL / 2} y={PAD + r * CELL + CELL - 4}
                                        textAnchor="middle" fontSize="7" fill="rgba(255,255,255,0.15)"
                                        transform={rotated ? `rotate(180 ${PAD + c * CELL + CELL / 2} ${PAD + r * CELL + CELL - 4})` : undefined}>营</text>
                                );
                                if (ct === 'hq') return (
                                    <text key={`lbl-${r}-${c}`}
                                        x={PAD + c * CELL + CELL / 2} y={PAD + r * CELL + CELL - 4}
                                        textAnchor="middle" fontSize="7" fill="rgba(255,255,255,0.15)"
                                        transform={rotated ? `rotate(180 ${PAD + c * CELL + CELL / 2} ${PAD + r * CELL + CELL - 4})` : undefined}>大本营</text>
                                );
                                return null;
                            })
                        )}

                        {/* Last move highlights */}
                        {state.lastMove && (
                            <>
                                <rect
                                    x={PAD + state.lastMove.from.col * CELL + 4}
                                    y={PAD + state.lastMove.from.row * CELL + 4}
                                    width={CELL - 8} height={CELL - 8}
                                    rx="5" fill="rgba(255,215,0,0.15)" stroke="#DAA520" strokeWidth="1.5"
                                />
                                <rect
                                    x={PAD + state.lastMove.to.col * CELL + 4}
                                    y={PAD + state.lastMove.to.row * CELL + 4}
                                    width={CELL - 8} height={CELL - 8}
                                    rx="5" fill="rgba(255,215,0,0.25)" stroke="#DAA520" strokeWidth="2"
                                />
                            </>
                        )}

                        {/* Valid move indicators */}
                        {validMoves.map(m => (
                            <g key={`vm-${m.row}-${m.col}`}>
                                {state.board[m.row][m.col] ? (
                                    <rect
                                        x={PAD + m.col * CELL + 4} y={PAD + m.row * CELL + 4}
                                        width={CELL - 8} height={CELL - 8}
                                        rx="5" fill="none" stroke="rgba(59,130,246,0.6)" strokeWidth="2.5"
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
                                        <rect
                                            x={cx - 22} y={cy - 16}
                                            width={44} height={32}
                                            rx="5"
                                            fill={piece.owner === 'red' ? '#7F1D1D' : '#1E3A5F'}
                                            stroke={isSel ? '#FFD700' : piece.owner === 'red' ? '#EF4444' : '#3B82F6'}
                                            strokeWidth={isSel ? 2.5 : 1.5}
                                        />
                                        <text
                                            x={cx} y={cy + 1}
                                            textAnchor="middle" dominantBaseline="central"
                                            fontSize="12" fontWeight="bold" fontFamily="serif"
                                            fill={piece.owner === 'red' ? '#FCA5A5' : '#93C5FD'}
                                            transform={rotated ? `rotate(180 ${cx} ${cy + 1})` : undefined}
                                        >
                                            {Junqi.getRankChar(piece.rank)}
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
                onNewGame={() => { clearSelection(); history.reset(Junqi.createInitialState()); }}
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
