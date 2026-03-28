'use client';

import { useI18n } from '@/lib/I18nContext';

interface GameControlsProps {
    canUndo: boolean;
    canRedo: boolean;
    isInMockMode: boolean;
    onUndo: () => void;
    onRedo: () => void;
    onEnterMock: () => void;
    onExitMock: () => void;
    onNewGame: () => void;
    onRotate?: () => void;
    statusText: string;
    moveHistory: { index: number; description: string }[];
    currentMoveIndex: number;
    onGoToMove?: (index: number) => void;
    children?: React.ReactNode;
    isOnline?: boolean;
    isMyTurn?: boolean;
    onlineBanner?: React.ReactNode;
}

export default function GameControls({
    canUndo, canRedo, isInMockMode,
    onUndo, onRedo, onEnterMock, onExitMock, onNewGame, onRotate,
    statusText, moveHistory, currentMoveIndex, onGoToMove,
    children,
    isOnline, isMyTurn, onlineBanner,
}: GameControlsProps) {
    const { t } = useI18n();

    return (
        <div className={`flex flex-col gap-3 w-full lg:w-72 shrink-0 max-h-[50%] lg:max-h-full overflow-y-auto ${isInMockMode ? 'ring-2 ring-yellow-400 rounded-xl' : ''
            }`}>
            {/* Online mode indicator */}
            {isOnline && (
                <div className={`text-sm font-semibold px-4 py-2 text-center border-b ${isMyTurn
                    ? 'bg-green-500/20 text-green-400 border-green-400/30'
                    : 'bg-orange-500/20 text-orange-400 border-orange-400/30'
                    }`}>
                    {isMyTurn ? '🟢 ' : '🔴 '}{onlineBanner}
                </div>
            )}

            {/* Mock mode indicator */}
            {isInMockMode && (
                <div className="bg-yellow-400/20 text-yellow-600 dark:text-yellow-300 text-sm font-semibold px-4 py-2 rounded-t-xl text-center border-b border-yellow-400/30">
                    {t('mockMode')}
                </div>
            )}

            {/* Status */}
            <div className="text-center font-semibold text-lg px-3 pt-2">{statusText}</div>

            {/* Extra content (e.g. Pass button for Go) */}
            {children}

            {/* Control buttons */}
            <div className="flex flex-wrap gap-2 justify-center px-3">
                <button
                    onClick={onUndo}
                    disabled={!canUndo || isOnline}
                    className="px-3 py-2 bg-th-btn text-th-text rounded-lg text-sm font-medium disabled:opacity-30 hover:bg-th-btn-h transition-colors"
                >
                    {t('undo')}
                </button>
                <button
                    onClick={onRedo}
                    disabled={!canRedo || isOnline}
                    className="px-3 py-2 bg-th-btn text-th-text rounded-lg text-sm font-medium disabled:opacity-30 hover:bg-th-btn-h transition-colors"
                >
                    {t('redo')}
                </button>
                {!isOnline && (
                    <>
                        {!isInMockMode ? (
                            <button
                                onClick={onEnterMock}
                                className="px-3 py-2 bg-yellow-600/80 text-yellow-50 rounded-lg text-sm font-medium hover:bg-yellow-600 transition-colors"
                            >
                                {t('mock')}
                            </button>
                        ) : (
                            <button
                                onClick={onExitMock}
                                className="px-3 py-2 bg-yellow-500 text-gray-900 rounded-lg text-sm font-semibold hover:bg-yellow-400 transition-colors"
                            >
                                {t('exitMock')}
                            </button>
                        )}
                        <button
                            onClick={onNewGame}
                            className="px-3 py-2 bg-red-700/80 text-red-50 rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
                        >
                            {t('newGame')}
                        </button>
                    </>
                )}
                {onRotate && (
                    <button
                        onClick={onRotate}
                        className="px-3 py-2 bg-th-btn text-th-text rounded-lg text-sm font-medium hover:bg-th-btn-h transition-colors"
                    >
                        {t('rotate')}
                    </button>
                )}
            </div>

            {/* Move list */}
            <div className="flex-1 overflow-y-auto max-h-40 lg:max-h-80 bg-th-surface/50 rounded-lg mx-3 mb-3">
                <div className="text-xs font-semibold text-th-text3 px-3 py-2 sticky top-0 bg-th-surface/90 backdrop-blur border-b border-th-border">
                    {t('moveHistory')}
                </div>
                <div className="p-1">
                    {moveHistory.slice(1).map((move, i) => (
                        <button
                            key={move.index}
                            onClick={() => onGoToMove?.(move.index)}
                            className={`block w-full text-left px-3 py-1 text-sm rounded transition-colors ${move.index === currentMoveIndex
                                ? 'bg-indigo-600/50 text-indigo-200 font-medium'
                                : 'text-th-text2 hover:bg-th-btn/50'
                                }`}
                        >
                            <span className="text-th-text3 mr-2 text-xs">{i + 1}.</span>
                            {move.description}
                        </button>
                    ))}
                    {moveHistory.length <= 1 && (
                        <div className="text-sm text-th-text3 text-center py-4">{t('noMoves')}</div>
                    )}
                </div>
            </div>
        </div>
    );
}
