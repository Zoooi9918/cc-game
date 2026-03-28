'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/I18nContext';
import { OnlineGameProvider } from '@/lib/useOnlineGame';
import { GAME_ROLES } from '@/lib/types/room';
import type { GameRoom, GameType } from '@/lib/types/room';
import dynamic from 'next/dynamic';

// Dynamic imports for all game components
const gameComponents: Record<GameType, ReturnType<typeof dynamic>> = {
    chess: dynamic(() => import('@/components/chess/ChessGame')),
    xiangqi: dynamic(() => import('@/components/xiangqi/XiangqiGame')),
    shogi: dynamic(() => import('@/components/shogi/ShogiGame')),
    gomoku: dynamic(() => import('@/components/gomoku/GomokuGame')),
    go: dynamic(() => import('@/components/go/GoGame')),
    'chinese-checkers': dynamic(() => import('@/components/chinese-checkers/ChineseCheckersGame')),
    morris: dynamic(() => import('@/components/morris/MorrisGame')),
    jungle: dynamic(() => import('@/components/jungle/JungleGame')),
    junqi: dynamic(() => import('@/components/junqi/JunqiGame')),
    fanorona: dynamic(() => import('@/components/fanorona/FanoronaGame')),
};

type Params = { params: Promise<{ roomId: string }> };

export default function RoomPage({ params }: Params) {
    const { data: session, status: authStatus } = useSession();
    const router = useRouter();
    const { locale } = useI18n();
    const isZh = locale === 'zh';

    const [roomId, setRoomId] = useState<string>('');
    const [room, setRoom] = useState<GameRoom | null>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    // Resolve params promise
    useEffect(() => {
        params.then(p => setRoomId(p.roomId.toUpperCase()));
    }, [params]);

    // Fetch room once roomId is resolved
    const fetchRoom = useCallback(async () => {
        if (!roomId) return;
        try {
            const res = await fetch(`/api/rooms/${roomId}`);
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            setRoom(data);
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : 'Room not found');
        } finally {
            setLoading(false);
        }
    }, [roomId]);

    useEffect(() => { fetchRoom(); }, [fetchRoom]);

    // Poll for opponent join while waiting
    useEffect(() => {
        if (!room || room.status !== 'waiting') return;
        const interval = setInterval(async () => {
            try {
                const res = await fetch(`/api/rooms/${roomId}`);
                if (!res.ok) return;
                const data = await res.json();
                if (data.status !== 'waiting') {
                    setRoom(data);
                }
            } catch { /* ignore */ }
        }, 2000);
        return () => clearInterval(interval);
    }, [room, roomId]);

    if (authStatus === 'loading' || loading) {
        return (
            <div className="flex items-center justify-center h-[calc(100vh-56px)]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500" />
            </div>
        );
    }

    if (!session?.user?.email) {
        return (
            <div className="flex flex-col items-center justify-center h-[calc(100vh-56px)] gap-4 p-6">
                <p className="text-th-text text-lg">{isZh ? '请先登录' : 'Please sign in first'}</p>
                <button onClick={() => router.push('/play')} className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold">
                    {isZh ? '前往登录' : 'Go to Sign In'}
                </button>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-[calc(100vh-56px)] gap-4 p-6">
                <p className="text-red-400 text-lg">{error}</p>
                <button onClick={() => router.push('/play')} className="px-6 py-3 bg-th-btn text-th-text rounded-xl font-medium">
                    ← {isZh ? '返回' : 'Back'}
                </button>
            </div>
        );
    }

    if (!room) return null;

    const roles = GAME_ROLES[room.gameType];
    const roleIdx = isZh ? 1 : 0;

    // Waiting for opponent
    if (room.status === 'waiting') {
        return (
            <div className="flex flex-col items-center justify-center h-[calc(100vh-56px)] gap-6 p-6">
                <div className="animate-pulse text-6xl">⏳</div>
                <h1 className="text-2xl font-bold text-th-text">
                    {isZh ? '等待对手加入...' : 'Waiting for opponent...'}
                </h1>
                <div className="bg-th-surface border-2 border-dashed border-th-border rounded-2xl p-8 text-center">
                    <p className="text-th-text3 text-sm mb-2">
                        {isZh ? '房间号' : 'Room Code'}
                    </p>
                    <p className="text-5xl font-mono font-bold text-indigo-400 tracking-[0.3em] select-all">
                        {room.roomId}
                    </p>
                    <p className="text-th-text3 text-sm mt-4">
                        {isZh ? '将此房间号分享给好友' : 'Share this code with your friend'}
                    </p>
                </div>
                <div className="text-th-text2 text-sm flex flex-col items-center gap-1">
                    <span>🎮 {isZh ? (
                        {
                            chess: '国际象棋', xiangqi: '象棋', shogi: '将棋', gomoku: '五子棋', go: '围棋',
                            'chinese-checkers': '跳棋', morris: '直棋', jungle: '斗兽棋', junqi: '军棋', fanorona: '迂棋',
                        } as Record<string, string>
                    )[room.gameType] : room.gameType}</span>
                    <span>
                        {isZh ? '你选择了: ' : 'You chose: '}
                        {room.sidePreference === 'first' ? roles.first[roleIdx]
                            : room.sidePreference === 'second' ? roles.second[roleIdx]
                                : (isZh ? '随机' : 'Random')}
                    </span>
                </div>
                <button
                    onClick={async () => {
                        await fetch(`/api/rooms/${roomId}`, { method: 'DELETE' });
                        router.push('/play');
                    }}
                    className="px-6 py-2 bg-red-700/80 text-red-50 rounded-xl text-sm font-medium hover:bg-red-700 transition-colors"
                >
                    {isZh ? '关闭房间' : 'Close Room'}
                </button>
            </div>
        );
    }

    // Game is active (or finished) — render the game component
    const GameComponent = gameComponents[room.gameType];
    if (!GameComponent) {
        return <div className="p-6 text-th-text">Unknown game type</div>;
    }

    return (
        <OnlineGameProvider roomId={roomId} room={room} myEmail={session.user.email}>
            <GameComponent />
        </OnlineGameProvider>
    );
}
