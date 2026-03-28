'use client';

import { useState, useCallback, useEffect } from 'react';
import { useGameHistory } from '@/lib/useGameHistory';
import * as Chess from '@/lib/games/chess';
import type { Position, PieceType } from '@/lib/games/chess';
import GameControls from '@/components/GameControls';
import GameInstructions from '@/components/GameInstructions';
import { useI18n } from '@/lib/I18nContext';
import { useOnlineGame } from '@/lib/useOnlineGame';

export default function ChessGame() {
    const history = useGameHistory(Chess.createInitialState());
    const state = history.currentState;
    const { t, locale } = useI18n();
    const [selected, setSelected] = useState<Position | null>(null);
    const [validMoves, setValidMoves] = useState<Position[]>([]);
    const [rotated, setRotated] = useState(false);
    const online = useOnlineGame();

    const clearSelection = useCallback(() => {
        setSelected(null);
        setValidMoves([]);
    }, []);

    const handleCellClick = useCallback((row: number, col: number) => {
        if (state.promotionPending || state.gameOver) return;
        if (online?.isOnline && !online.isMyTurn) return;

        const piece = state.board[row][col];

        if (selected) {
            if (validMoves.some(m => m.row === row && m.col === col)) {
                const notation = Chess.getMoveNotation(state, selected, { row, col });
                const result = Chess.makeMove(state, selected, { row, col });
                if (result) {
                    history.push(result, notation);
                    if (online && !result.promotionPending) {
                        online.sendMove(result, notation);
                    }
                    clearSelection();
                    return;
                }
            }
            if (piece && piece.color === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(Chess.getValidMoves(state, { row, col }));
                return;
            }
            clearSelection();
        } else {
            if (piece && piece.color === state.currentPlayer) {
                setSelected({ row, col });
                setValidMoves(Chess.getValidMoves(state, { row, col }));
            }
        }
    }, [state, selected, validMoves, history, clearSelection, online]);

    const handlePromotion = useCallback((type: PieceType) => {
        const result = Chess.completePromotion(state, type);
        if (result) {
            const pending = state.promotionPending!;
            const notation = Chess.getMoveNotation(
                { ...state, promotionPending: null },
                pending.from, pending.to
            ) + '=' + type[0].toUpperCase();
            history.push(result, notation);
            if (online) {
                online.sendMove(result, notation);
            }
        }
    }, [state, history, online]);

    const isValidTarget = (r: number, c: number) => validMoves.some(m => m.row === r && m.col === c);
    const isLastMove = (r: number, c: number) =>
        state.lastMove && ((state.lastMove.from.row === r && state.lastMove.from.col === c) ||
            (state.lastMove.to.row === r && state.lastMove.to.col === c));
    const isKingInCheck = (r: number, c: number) => {
        const piece = state.board[r][c];
        return state.isCheck && piece?.type === 'king' && piece.color === state.currentPlayer;
    };

    const wName = locale === 'zh' ? '♔ 白方' : '♔ White';
    const bName = locale === 'zh' ? '♚ 黑方' : '♚ Black';
    const cur = state.currentPlayer === 'white' ? wName : bName;
    const winner = state.winner === 'white' ? wName : bName;
    const statusText = state.isCheckmate
        ? t('checkmate', winner)
        : state.isStalemate
            ? t('stalemate')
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

    const capturedDisplay = (color: 'white' | 'black') => {
        const pieces = state.capturedPieces[color];
        if (pieces.length === 0) return null;
        const enemy: Chess.ChessPlayer = color === 'white' ? 'black' : 'white';
        return pieces.map((type, i) => (
            <span key={i} className="text-lg">{Chess.getPieceSymbol({ type, color: enemy, hasMoved: true })}</span>
        ));
    };

    return (
        <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start justify-center p-4 h-[calc(100vh-56px)] overflow-hidden">
            <GameInstructions title={locale === 'zh' ? '国际象棋 — 玩法说明' : 'Chess — How to Play'}>
                {locale === 'zh' ? (<>
                    <p><strong>国际象棋</strong>在8×8棋盘上进行的经典策略游戏。</p>
                    <p><strong>棋子：</strong>国王、皇后、车、象、马、兵 — 各有不同走法。</p>
                    <p><strong>特殊走法：</strong></p>
                    <ul className="list-disc list-inside ml-2">
                        <li><strong>王车易位：</strong>国王和车交换位置（双方都未移动过且路径无阻挡）。</li>
                        <li><strong>吃过路兵：</strong>兵可以吃掉刚走两格的对方兵。</li>
                        <li><strong>升变：</strong>兵到达底线可升变为皇后、车、象或马。</li>
                    </ul>
                    <p><strong>目标：</strong>将杀对方国王（使其被攻击且无法逃脱）。</p>
                </>) : (<>
                    <p><strong>Chess</strong> is the classic strategy board game played on an 8×8 board.</p>
                    <p><strong>Pieces:</strong> King, Queen, Rook, Bishop, Knight, Pawn — each moves differently.</p>
                    <p><strong>Special moves:</strong></p>
                    <ul className="list-disc list-inside ml-2">
                        <li><strong>Castling:</strong> King + Rook swap if neither has moved and path is clear.</li>
                        <li><strong>En passant:</strong> A pawn can capture an opponent&apos;s pawn that just moved two squares.</li>
                        <li><strong>Promotion:</strong> A pawn reaching the last rank promotes to Queen, Rook, Bishop, or Knight.</li>
                    </ul>
                    <p><strong>Goal:</strong> Checkmate the opponent&apos;s King (it&apos;s in check with no legal escape).</p>
                </>)}
            </GameInstructions>

            {/* Board area */}
            <div className="flex-1 flex flex-col items-center gap-2 min-h-0 min-w-0 w-full lg:self-stretch justify-center">
                {/* Top captured pieces */}
                <div className="flex flex-wrap gap-0.5 min-h-[28px]">{capturedDisplay(rotated ? 'white' : 'black')}</div>

                {/* Rank labels + board */}
                <div className="flex items-stretch flex-1 min-h-0 max-w-full">
                    {/* Rank labels */}
                    <div className="flex flex-col justify-around pr-1 text-xs text-gray-400 font-mono">
                        {(rotated ? [...Chess.ROW_LABELS].reverse() : Chess.ROW_LABELS).map(l => <span key={l} className="leading-none">{l}</span>)}
                    </div>

                    {/* Chess board */}
                    <div
                        className="grid grid-cols-8 border-2 border-amber-900 rounded shadow-xl"
                        style={{ aspectRatio: '1', maxHeight: '100%', maxWidth: '100%' }}
                    >
                        {(rotated
                            ? [...state.board].reverse().map(row => [...row].reverse())
                            : state.board
                        ).flatMap((row, vi) =>
                            row.map((piece, vj) => {
                                const r = rotated ? 7 - vi : vi;
                                const c = rotated ? 7 - vj : vj;
                                const isLight = (r + c) % 2 === 0;
                                const isSelected = selected?.row === r && selected?.col === c;
                                const isTarget = isValidTarget(r, c);
                                const isLast = isLastMove(r, c);
                                const inCheck = isKingInCheck(r, c);

                                return (
                                    <div
                                        key={`${r}-${c}`}
                                        className={`relative flex items-center justify-center cursor-pointer select-none transition-colors aspect-square
                      ${isLight ? 'bg-amber-100' : 'bg-amber-700'}
                      ${isSelected ? 'ring-2 ring-inset ring-blue-500' : ''}
                      ${isLast ? (isLight ? 'bg-yellow-200' : 'bg-yellow-600') : ''}
                      ${inCheck ? 'bg-red-400' : ''}
                    `}
                                        onClick={() => handleCellClick(r, c)}
                                    >
                                        {piece && (
                                            <span className={`text-[clamp(24px,5vw,48px)] leading-none
                                                ${piece.color === 'white'
                                                    ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] [text-shadow:_0_0_3px_rgba(0,0,0,0.6),_0_1px_2px_rgba(0,0,0,0.8)]'
                                                    : 'text-gray-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.3)]'
                                                }`}>
                                                {Chess.getPieceSymbol(piece)}
                                            </span>
                                        )}
                                        {isTarget && !piece && (
                                            <div className="absolute w-[25%] h-[25%] rounded-full bg-blue-500/40" />
                                        )}
                                        {isTarget && piece && (
                                            <div className="absolute inset-0 rounded-sm ring-2 ring-inset ring-blue-500/60" />
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* File labels */}
                <div className="flex justify-around w-full pl-4 text-xs text-gray-400 font-mono">
                    {(rotated ? [...Chess.COL_LABELS].reverse() : Chess.COL_LABELS).map(l => <span key={l}>{l}</span>)}
                </div>

                {/* Bottom captured pieces */}
                <div className="flex flex-wrap gap-0.5 min-h-[28px]">{capturedDisplay(rotated ? 'black' : 'white')}</div>

                {/* Promotion dialog */}
                {state.promotionPending && (
                    <div className="flex gap-2 items-center bg-th-elevated rounded-xl px-4 py-3 shadow-xl border border-th-border">
                        <span className="text-sm text-th-text2 mr-2">{t('promoteTo')}</span>
                        {(['queen', 'rook', 'bishop', 'knight'] as PieceType[]).map(type => (
                            <button
                                key={type}
                                className="text-4xl p-2 hover:bg-th-btn rounded-lg transition-colors"
                                onClick={() => handlePromotion(type)}
                            >
                                {Chess.getPieceSymbol({ type, color: state.currentPlayer, hasMoved: true })}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Controls */}
            <GameControls
                canUndo={history.canUndo}
                canRedo={history.canRedo}
                isInMockMode={history.isInMockMode}
                onUndo={() => { clearSelection(); history.undo(); }}
                onRedo={() => { clearSelection(); history.redo(); }}
                onEnterMock={history.enterMockMode}
                onExitMock={() => { clearSelection(); history.exitMockMode(); }}
                onNewGame={() => { clearSelection(); history.reset(Chess.createInitialState()); }}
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
