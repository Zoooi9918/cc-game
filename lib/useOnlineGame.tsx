'use client';

import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import type { GameRoom, GameType } from '@/lib/types/room';

interface OnlineContextValue {
    isOnline: true;
    roomId: string;
    room: GameRoom;
    myEmail: string;
    myRole: 'first' | 'second';
    isMyTurn: boolean;
    opponentJoined: boolean;
    // Call after making a move to sync with server
    sendMove: (gameState: unknown, notation: string) => void;
    // Latest state from the opponent (null = no new state)
    latestOpponentState: { gameState: unknown; notation: string; moveCount: number } | null;
    // Mark that we consumed the latest opponent state
    ackOpponentState: () => void;
}

const OnlineContext = createContext<OnlineContextValue | null>(null);

export function useOnlineGame(): OnlineContextValue | null {
    return useContext(OnlineContext);
}

interface Props {
    roomId: string;
    room: GameRoom;
    myEmail: string;
    children: ReactNode;
}

export function OnlineGameProvider({ roomId, room: initialRoom, myEmail, children }: Props) {
    const [room, setRoom] = useState(initialRoom);
    const [latestOpponentState, setLatestOpponentState] = useState<{
        gameState: unknown; notation: string; moveCount: number;
    } | null>(null);
    const localMoveCountRef = useRef(initialRoom.moveCount);
    const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const myRole: 'first' | 'second' = room.firstPlayer === myEmail ? 'first' : 'second';
    const opponentJoined = !!room.opponent;

    // Determine whose turn it is: first player starts, alternates each move
    const isFirstPlayerTurn = room.moveCount % 2 === 0;
    const isMyTurn = opponentJoined && (
        (myRole === 'first' && isFirstPlayerTurn) ||
        (myRole === 'second' && !isFirstPlayerTurn)
    );

    // Send a move to the server
    const sendMove = useCallback(async (gameState: unknown, notation: string) => {
        const newMoveCount = localMoveCountRef.current + 1;
        localMoveCountRef.current = newMoveCount;
        // Update room.moveCount immediately so isMyTurn flips right away
        setRoom(prev => ({ ...prev, moveCount: newMoveCount, lastMoveBy: myEmail }));
        try {
            await fetch(`/api/rooms/${roomId}/move`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ gameState, notation, moveCount: newMoveCount }),
            });
        } catch (e) {
            console.error('Failed to send move', e);
        }
    }, [roomId, myEmail]);

    // Acknowledge received opponent state
    const ackOpponentState = useCallback(() => {
        setLatestOpponentState(null);
    }, []);

    // Poll for updates
    useEffect(() => {
        const poll = async () => {
            try {
                const res = await fetch(`/api/rooms/${roomId}/move`);
                if (!res.ok) return;
                const data = await res.json();

                // Check if opponent joined
                if (data.opponent && !room.opponent) {
                    setRoom(prev => ({
                        ...prev,
                        opponent: data.opponent,
                        firstPlayer: data.firstPlayer,
                        secondPlayer: data.secondPlayer,
                        status: data.status,
                    }));
                }

                // Check for new moves from opponent
                if (data.moveCount > localMoveCountRef.current && data.lastMoveBy !== myEmail) {
                    localMoveCountRef.current = data.moveCount;
                    setLatestOpponentState({
                        gameState: data.gameState,
                        notation: data.lastMoveNotation,
                        moveCount: data.moveCount,
                    });
                    setRoom(prev => ({ ...prev, moveCount: data.moveCount }));
                }
            } catch {
                // ignore polling errors
            }
        };

        pollRef.current = setInterval(poll, 1500);
        return () => {
            if (pollRef.current) clearInterval(pollRef.current);
        };
    }, [roomId, myEmail, room.opponent]);

    const value: OnlineContextValue = {
        isOnline: true,
        roomId,
        room,
        myEmail,
        myRole,
        isMyTurn,
        opponentJoined,
        sendMove,
        latestOpponentState,
        ackOpponentState,
    };

    return (
        <OnlineContext.Provider value={value}>
            {children}
        </OnlineContext.Provider>
    );
}
