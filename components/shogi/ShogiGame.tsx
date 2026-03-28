'use client';

import { useState, useCallback, useEffect } from 'react';
import { useGameHistory } from '@/lib/useGameHistory';
import * as Shogi from '@/lib/games/shogi';
import type { Position, ShogiPieceType } from '@/lib/games/shogi';
import GameControls from '@/components/GameControls';
import GameInstructions from '@/components/GameInstructions';
import { useI18n } from '@/lib/I18nContext';
import { useOnlineGame } from '@/lib/useOnlineGame';

const ROWS = 9;
const COLS = 9;
const CELL = 52;
const PAD = 28;
const W = COLS * CELL + 2 * PAD;
const H = ROWS * CELL + 2 * PAD;

export default function ShogiGame() {
    const history = useGameHistory(Shogi.createInitialState());
    const state = history.currentState;
    const { t, locale } = useI18n();
    const [selected, setSelected] = useState<Position | null>(null);
    const [rotated, setRotated] = useState(false);
    const [validMoves, setValidMoves] = useState<Position[]>([]);
    const [dropPiece, setDropPiece] = useState<ShogiPieceType | null>(null);
    const [dropTargets, setDropTargets] = useState<Position[]>([]);
    const [promotionPrompt, setPromotionPrompt] = useState<{ from: Position; to: Position } | null>(null);
    const online = useOnlineGame();

    const clearSelection = useCallback(() => {
        setSelected(null);
        setValidMoves([]);
        setDropPiece(null);
        setDropTargets([]);
        setPromotionPrompt(null);
    }, []);

    const handleBoardClick = useCallback((row: number, col: number) => {
        if (state.gameOver || promotionPrompt) return;
        if (online?.isOnline && !online.isMyTurn) return;
        const piece = state.board[row][col];

        // Dropping from hand
        if (dropPiece) {
            if (dropTargets.some(t => t.row === row && t.col === col)) {
                const droppedPiece = { type: dropPiece, owner: state.currentPlayer } as Shogi.ShogiPiece;
                const result = Shogi.makeDrop(state, dropPiece, { row, col });
                if (result) {
                    const desc = Shogi.getMoveDescription(droppedPiece, { row, col }, true, false);
                    history.push(result, desc);
                    if (online) online.sendMove(result, desc);
                    clearSelection();
                    return;
                }
            }
            clearSelection();
            return;
        }

        // Moving on board
        if (selected) {
            if (validMoves.some(m => m.row === row && m.col === col)) {
                const movingPiece = state.board[selected.row][selected.col]!;
                const promo = Shogi.shouldPromote(movingPiece, selected.row, row);
                if (promo === 'must') {
                    const result = Shogi.makeMove(state, selected, { row, col }, true);
                    if (result) {
                        const desc = Shogi.getMoveDescription(movingPiece, { row, col }, false, true);
                        history.push(result, desc);
                        if (online) online.sendMove(result, desc);
                        clearSelection();
                    }
                } else if (promo === 'may') {
                    setPromotionPrompt({ from: selected, to: { row, col } });
                } else {
                    const result = Shogi.makeMove(state, selected, { row, col }, false);
                    if (result) {
                        const desc = Shogi.getMoveDescription(movingPiece, { row, col }, false, false);
                        history.push(result, desc);
                        if (online) online.sendMove(result, desc);
                        clearSelection();
                    }
                }
                return;
            }
            if (piece && piece.owner === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(Shogi.getValidMoves(state, { row, col }));
                return;
            }
            clearSelection();
        } else {
            if (piece && piece.owner === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(Shogi.getValidMoves(state, { row, col }));
            }
        }
    }, [state, selected, validMoves, dropPiece, dropTargets, promotionPrompt, history, clearSelection, online]);

    const handleHandClick = useCallback((pieceType: ShogiPieceType) => {
        if (state.gameOver) return;
        clearSelection();
        const targets = Shogi.getDropTargets(state, pieceType);
        if (targets.length > 0) {
            setDropPiece(pieceType);
            setDropTargets(targets);
        }
    }, [state, clearSelection]);

    const handlePromotion = useCallback((promote: boolean) => {
        if (!promotionPrompt) return;
        const { from, to } = promotionPrompt;
        const movingPiece = state.board[from.row][from.col]!;
        const result = Shogi.makeMove(state, from, to, promote);
        if (result) {
            const desc = Shogi.getMoveDescription(movingPiece, to, false, promote);
            history.push(result, desc);
            if (online) online.sendMove(result, desc);
            clearSelection();
        }
    }, [promotionPrompt, state, history, clearSelection, online]);

    const isTarget = (r: number, c: number) => validMoves.some(m => m.row === r && m.col === c);
    const isDropTarget = (r: number, c: number) => dropTargets.some(t => t.row === r && t.col === c);

    const sName = locale === 'zh' ? '☗ 先手' : '☗ Sente (先手)';
    const gName = locale === 'zh' ? '☖ 后手' : '☖ Gote (後手)';
    const cur = state.currentPlayer === 'sente' ? sName : gName;
    const winner = state.winner === 'sente' ? sName : gName;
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

    const renderHand = (player: Shogi.ShogiPlayer) => {
        const hand = state.hand[player];
        const counts = new Map<ShogiPieceType, number>();
        hand.forEach(p => counts.set(p, (counts.get(p) || 0) + 1));
        const isCurrent = state.currentPlayer === player;

        return (
            <div className={`flex flex-wrap gap-1 px-2 py-1 rounded-lg min-h-[36px] ${isCurrent ? 'bg-th-surface' : 'bg-th-elevated'}`}>
                {Array.from(counts.entries()).map(([type, count]) => (
                    <button
                        key={type}
                        onClick={() => isCurrent && !state.gameOver && handleHandClick(type)}
                        className={`px-1.5 py-0.5 rounded text-sm font-bold border transition-colors
              ${dropPiece === type ? 'bg-blue-600 border-blue-400 text-white' : ''}
              ${isCurrent && !state.gameOver ? 'cursor-pointer hover:bg-th-btn-h border-th-border' : 'cursor-default border-th-border'}
              ${player === 'sente' ? 'text-orange-300' : 'text-sky-300'}
            `}
                    >
                        {Shogi.getPieceChar({ type, owner: player })}{count > 1 ? `×${count}` : ''}
                    </button>
                ))}
                {counts.size === 0 && <span className="text-xs text-th-text3 self-center">{t('empty')}</span>}
            </div>
        );
    };

    return (
        <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start justify-center p-4 h-[calc(100vh-56px)] overflow-hidden">
            <GameInstructions title={locale === 'zh' ? '将棋 — 玩法说明' : 'Shogi (将棋) — How to Play'}>
                {locale === 'zh' ? (
                    <>
                        <p><strong>将棋</strong>在9×9棋盘上进行，每方20枚棋子。</p>
                        <p><strong>棋子：</strong>王将、飞车、角行、金将、银将、桂马、香车、步兵。</p>
                        <p><strong>吃子与打入：</strong>吃掉的棋子归己方所有，可以打入棋盘任意空位。</p>
                        <p><strong>升变：</strong>大多数棋子进入对方阵地（最后三行）时可以升变。步兵、桂马、香车到达底行必须升变。</p>
                        <p><strong>目标：</strong>将杀对方王将。</p>
                        <p><strong>打入限制：</strong>不能在已有己方步兵的列打入步兵，不能打步将杀。</p>
                    </>
                ) : (
                    <>
                        <p><strong>Shogi</strong> (Japanese Chess) is played on a 9×9 board. Each player starts with 20 pieces.</p>
                        <p><strong>Pieces:</strong> King (王), Rook (飛), Bishop (角), Gold (金), Silver (銀), Knight (桂), Lance (香), Pawn (歩).</p>
                        <p><strong>Capture & Drop:</strong> Captured pieces switch sides and can be <em>dropped</em> back onto the board as your own piece on any empty square (with restrictions).</p>
                        <p><strong>Promotion:</strong> Most pieces can promote when entering the last 3 rows of the opponent&apos;s territory. Pawns, Lances, and Knights <em>must</em> promote if they reach the back rows.</p>
                        <p><strong>Goal:</strong> Checkmate the opponent&apos;s King (place it under attack with no escape).</p>
                        <p><strong>Drop restrictions:</strong> Cannot drop a pawn in a column already containing your unpromoted pawn. Cannot drop a pawn to immediately checkmate.</p>
                    </>
                )}
            </GameInstructions>

            <div className="flex-1 flex flex-col items-center gap-2 min-h-0 min-w-0 w-full lg:self-stretch">
                {/* Top hand (gote normally, sente when rotated) */}
                <div className="w-full">
                    <div className="text-xs text-th-text3 mb-1">{rotated ? t('senteHand') : t('goteHand')}</div>
                    {renderHand(rotated ? 'sente' : 'gote')}
                </div>

                <svg
                    viewBox={`0 0 ${W} ${H}`}
                    className="w-full flex-1 min-h-0"
                    style={{ touchAction: 'none' }}
                >
                    <g transform={rotated ? `rotate(180 ${W / 2} ${H / 2})` : undefined}>
                        {/* Board background */}
                        <rect width={W} height={H} rx="6" fill="#E8C37C" />

                        {/* Grid */}
                        {Array.from({ length: ROWS + 1 }).map((_, i) => (
                            <line key={`h${i}`}
                                x1={PAD} y1={PAD + i * CELL}
                                x2={PAD + COLS * CELL} y2={PAD + i * CELL}
                                stroke="#5D4037" strokeWidth="0.8"
                            />
                        ))}
                        {Array.from({ length: COLS + 1 }).map((_, i) => (
                            <line key={`v${i}`}
                                x1={PAD + i * CELL} y1={PAD}
                                x2={PAD + i * CELL} y2={PAD + ROWS * CELL}
                                stroke="#5D4037" strokeWidth="0.8"
                            />
                        ))}

                        {/* Star points */}
                        {[[2, 3], [2, 6], [5, 0], [5, 3], [5, 6], [5, 8]].map(([r, c]) => (
                            <circle key={`sp-${r}-${c}`}
                                cx={PAD + c * CELL + CELL} cy={PAD + r * CELL + CELL} r={3} fill="#5D4037"
                            />
                        ))}

                        {/* Valid move / drop target highlights */}
                        {state.board.flatMap((row, r) =>
                            row.map((_, c) => {
                                const valid = isTarget(r, c) || isDropTarget(r, c);
                                if (!valid) return null;
                                const hasPiece = state.board[r][c] !== null;
                                return hasPiece ? (
                                    <rect key={`vm-${r}-${c}`}
                                        x={PAD + c * CELL + 2} y={PAD + r * CELL + 2}
                                        width={CELL - 4} height={CELL - 4}
                                        rx="3" fill="none" stroke="rgba(59,130,246,0.6)" strokeWidth="2.5"
                                    />
                                ) : (
                                    <circle key={`vm-${r}-${c}`}
                                        cx={PAD + c * CELL + CELL / 2} cy={PAD + r * CELL + CELL / 2}
                                        r={6} fill="rgba(59,130,246,0.5)"
                                    />
                                );
                            })
                        )}

                        {/* Last move highlight */}
                        {state.lastMove && (
                            <>
                                {state.lastMove.from && (
                                    <rect
                                        x={PAD + state.lastMove.from.col * CELL + 1}
                                        y={PAD + state.lastMove.from.row * CELL + 1}
                                        width={CELL - 2} height={CELL - 2}
                                        rx="3" fill="rgba(255,215,0,0.2)"
                                    />
                                )}
                                <rect
                                    x={PAD + state.lastMove.to.col * CELL + 1}
                                    y={PAD + state.lastMove.to.row * CELL + 1}
                                    width={CELL - 2} height={CELL - 2}
                                    rx="3" fill="rgba(255,215,0,0.3)"
                                />
                            </>
                        )}

                        {/* Pieces */}
                        {state.board.map((row, r) =>
                            row.map((piece, c) => {
                                if (!piece) return null;
                                const isSel = selected?.row === r && selected?.col === c;
                                const cx = PAD + c * CELL + CELL / 2;
                                const cy = PAD + r * CELL + CELL / 2;
                                const isGote = piece.owner === 'gote';
                                const promoted = Shogi.isPromoted(piece.type);

                                return (
                                    <g key={`p-${r}-${c}`} transform={`translate(${cx},${cy})${isGote ? ' rotate(180)' : ''}`}>
                                        {/* Piece pentagon */}
                                        <polygon
                                            points="-16,-20 16,-20 20,-4 0,22 -20,-4"
                                            fill={isSel ? '#FFE082' : '#F5DEB3'}
                                            stroke={isSel ? '#3B82F6' : '#8B4513'}
                                            strokeWidth={isSel ? 2.5 : 1.5}
                                        />
                                        <text
                                            textAnchor="middle" dominantBaseline="central"
                                            fontSize="18" fontWeight="bold" fontFamily="serif"
                                            fill={promoted ? '#CC0000' : '#333'}
                                            y={-1}
                                            transform={rotated ? 'rotate(180)' : undefined}
                                        >
                                            {Shogi.getPieceChar(piece)}
                                        </text>
                                    </g>
                                );
                            })
                        )}

                        {/* Clickable cells */}
                        {Array.from({ length: ROWS }).flatMap((_, r) =>
                            Array.from({ length: COLS }).map((_, c) => (
                                <rect
                                    key={`click-${r}-${c}`}
                                    x={PAD + c * CELL} y={PAD + r * CELL}
                                    width={CELL} height={CELL}
                                    fill="transparent" className="cursor-pointer"
                                    onClick={() => handleBoardClick(r, c)}
                                />
                            ))
                        )}
                    </g>
                </svg>

                {/* Bottom hand (sente normally, gote when rotated) */}
                <div className="w-full">
                    <div className="text-xs text-th-text3 mb-1">{rotated ? t('goteHand') : t('senteHand')}</div>
                    {renderHand(rotated ? 'gote' : 'sente')}
                </div>
            </div>

            {/* Promotion dialog */}
            {promotionPrompt && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className="bg-th-elevated border border-th-border rounded-xl p-6 shadow-2xl flex flex-col items-center gap-4">
                        <p className="text-th-text font-medium">{t('promoteQuestion')}</p>
                        <div className="flex gap-4">
                            <button onClick={() => handlePromotion(true)}
                                className="px-6 py-3 bg-red-600 text-white rounded-lg font-bold hover:bg-red-500 transition-colors">
                                {t('promote')}
                            </button>
                            <button onClick={() => handlePromotion(false)}
                                className="px-6 py-3 bg-th-btn text-th-text rounded-lg font-bold hover:bg-th-btn-h transition-colors">
                                {t('decline')}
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
                onNewGame={() => { clearSelection(); history.reset(Shogi.createInitialState()); }}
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
