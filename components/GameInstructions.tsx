'use client';

import { useState } from 'react';

interface GameInstructionsProps {
    title: string;
    children: React.ReactNode;
}

export default function GameInstructions({ title, children }: GameInstructionsProps) {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <>
            <button
                onClick={() => setIsOpen(true)}
                className="fixed top-16 right-4 z-30 w-9 h-9 flex items-center justify-center rounded-full bg-th-surface border border-th-border text-th-text2 hover:bg-th-btn hover:text-th-text transition-colors shadow-lg text-lg font-bold"
                aria-label="Game instructions"
                title="How to play"
            >
                ?
            </button>

            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setIsOpen(false)}>
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
                    <div
                        className="relative bg-th-elevated border border-th-border rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="sticky top-0 bg-th-elevated border-b border-th-border px-6 py-4 flex items-center justify-between rounded-t-2xl">
                            <h2 className="text-xl font-bold text-th-text">{title}</h2>
                            <button
                                onClick={() => setIsOpen(false)}
                                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-th-btn text-th-text3 hover:text-th-text transition-colors"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="px-6 py-4 text-th-text2 text-sm leading-relaxed space-y-3">
                            {children}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
