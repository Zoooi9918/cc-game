'use client';

import { useState } from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/I18nContext';
import type { GameType, SidePreference } from '@/lib/types/room';
import type { TranslationKey } from '@/lib/translations';

const GAME_LIST: { key: GameType; nameKey: TranslationKey; icon: string }[] = [
    { key: 'chess', nameKey: 'chess', icon: '♔' },
    { key: 'xiangqi', nameKey: 'xiangqi', icon: '🀄' },
    { key: 'shogi', nameKey: 'shogi', icon: '☗' },
    { key: 'gomoku', nameKey: 'gomoku', icon: '⚫' },
    { key: 'go', nameKey: 'go', icon: '⚪' },
    { key: 'chinese-checkers', nameKey: 'chineseCheckers', icon: '🔴' },
    { key: 'morris', nameKey: 'morris', icon: '⭕' },
    { key: 'jungle', nameKey: 'jungle', icon: '🦁' },
    { key: 'junqi', nameKey: 'junqi', icon: '🎖️' },
    { key: 'fanorona', nameKey: 'fanorona', icon: '◆' },
];

export default function PlayPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const { t, locale } = useI18n();

    const [mode, setMode] = useState<'menu' | 'create' | 'join'>('menu');
    const [selectedGame, setSelectedGame] = useState<GameType | null>(null);
    const [sidePreference, setSidePreference] = useState<SidePreference>('random');
    const [joinCode, setJoinCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const isZh = locale === 'zh';

    if (status === 'loading') {
        return (
            <div className="flex items-center justify-center h-[calc(100vh-56px)]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500" />
            </div>
        );
    }

    if (!session) {
        return (
            <div className="flex flex-col items-center justify-center h-[calc(100vh-56px)] gap-6 p-6">
                <div className="text-6xl">🎮</div>
                <h1 className="text-3xl font-bold text-th-text text-center">
                    {isZh ? '在线对弈' : 'Online Play'}
                </h1>
                <p className="text-th-text2 text-center max-w-md">
                    {isZh
                        ? '登录 Google 账号以创建或加入对弈房间，与好友在线对战。'
                        : 'Sign in with Google to create or join game rooms and play online with friends.'}
                </p>
                <button
                    onClick={() => signIn('google')}
                    className="flex items-center gap-3 px-6 py-3 bg-white text-gray-800 border border-gray-300 rounded-xl shadow-md hover:shadow-lg transition-all font-medium text-lg"
                >
                    <svg className="w-6 h-6" viewBox="0 0 24 24">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                    </svg>
                    {isZh ? '使用 Google 登录' : 'Sign in with Google'}
                </button>
                <p className="text-sm text-th-text3 text-center">
                    {isZh
                        ? '单机游戏无需登录，直接从导航栏选择游戏即可。'
                        : 'Offline games don\'t require sign-in — just pick a game from the nav.'}
                </p>
            </div>
        );
    }

    const handleCreateRoom = async () => {
        if (!selectedGame) return;
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/rooms', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ gameType: selectedGame, sidePreference }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            router.push(`/play/${data.roomId}`);
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : 'Failed to create room');
        } finally {
            setLoading(false);
        }
    };

    const handleJoinRoom = async () => {
        const code = joinCode.trim().toUpperCase();
        if (code.length < 4) return;
        setLoading(true);
        setError('');
        try {
            const res = await fetch(`/api/rooms/${code}`, {
                method: 'PATCH',
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            router.push(`/play/${code}`);
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : 'Failed to join room');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-56px)] gap-6 p-6">
            {/* User info */}
            <div className="flex items-center gap-3 bg-th-surface rounded-xl px-4 py-2 border border-th-border">
                {session.user?.image && (
                    <img src={session.user.image} alt="" className="w-8 h-8 rounded-full" />
                )}
                <span className="text-th-text font-medium">{session.user?.name}</span>
                <button
                    onClick={() => signOut()}
                    className="text-sm text-th-text3 hover:text-red-400 transition-colors ml-2"
                >
                    {isZh ? '退出' : 'Sign out'}
                </button>
            </div>

            <h1 className="text-3xl font-bold text-th-text">
                {isZh ? '🎮 在线对弈' : '🎮 Online Play'}
            </h1>

            {error && (
                <div className="bg-red-500/10 text-red-400 px-4 py-2 rounded-lg text-sm border border-red-500/20">
                    {error}
                </div>
            )}

            {/* Menu mode */}
            {mode === 'menu' && (
                <div className="flex flex-col gap-4 w-full max-w-sm">
                    <button
                        onClick={() => setMode('create')}
                        className="w-full py-4 bg-indigo-600 text-white rounded-xl text-lg font-bold hover:bg-indigo-500 transition-colors shadow-lg"
                    >
                        {isZh ? '🏠 创建房间' : '🏠 Create Room'}
                    </button>
                    <button
                        onClick={() => setMode('join')}
                        className="w-full py-4 bg-th-btn text-th-text rounded-xl text-lg font-bold hover:bg-th-btn-h transition-colors border border-th-border"
                    >
                        {isZh ? '🚪 加入房间' : '🚪 Join Room'}
                    </button>
                </div>
            )}

            {/* Create room mode */}
            {mode === 'create' && (
                <div className="flex flex-col gap-5 w-full max-w-md">
                    <button onClick={() => { setMode('menu'); setSelectedGame(null); }} className="text-th-text2 hover:text-th-text text-sm self-start">
                        ← {isZh ? '返回' : 'Back'}
                    </button>

                    <h2 className="text-xl font-bold text-th-text">{isZh ? '选择游戏' : 'Choose Game'}</h2>
                    <div className="grid grid-cols-2 gap-2">
                        {GAME_LIST.map(g => (
                            <button
                                key={g.key}
                                onClick={() => setSelectedGame(g.key)}
                                className={`flex items-center gap-2 px-4 py-3 rounded-xl text-left font-medium transition-colors border ${selectedGame === g.key
                                    ? 'bg-indigo-600 text-white border-indigo-500'
                                    : 'bg-th-surface text-th-text border-th-border hover:bg-th-btn'
                                    }`}
                            >
                                <span>{g.icon}</span>
                                <span>{t(g.nameKey)}</span>
                            </button>
                        ))}
                    </div>

                    {selectedGame && (
                        <>
                            <h2 className="text-xl font-bold text-th-text">{isZh ? '选择先后手' : 'Choose Side'}</h2>
                            <div className="flex gap-2">
                                {(['first', 'second', 'random'] as SidePreference[]).map(pref => (
                                    <button
                                        key={pref}
                                        onClick={() => setSidePreference(pref)}
                                        className={`flex-1 py-3 rounded-xl font-bold text-sm transition-colors border ${sidePreference === pref
                                            ? 'bg-indigo-600 text-white border-indigo-500'
                                            : 'bg-th-surface text-th-text border-th-border hover:bg-th-btn'
                                            }`}
                                    >
                                        {pref === 'first'
                                            ? (isZh ? '先手' : 'First')
                                            : pref === 'second'
                                                ? (isZh ? '后手' : 'Second')
                                                : (isZh ? '随机' : 'Random')}
                                    </button>
                                ))}
                            </div>

                            <button
                                onClick={handleCreateRoom}
                                disabled={loading}
                                className="w-full py-4 bg-green-600 text-white rounded-xl text-lg font-bold hover:bg-green-500 disabled:opacity-50 transition-colors shadow-lg"
                            >
                                {loading
                                    ? (isZh ? '创建中...' : 'Creating...')
                                    : (isZh ? '✓ 创建房间' : '✓ Create Room')}
                            </button>
                        </>
                    )}
                </div>
            )}

            {/* Join room mode */}
            {mode === 'join' && (
                <div className="flex flex-col gap-5 w-full max-w-sm">
                    <button onClick={() => { setMode('menu'); setJoinCode(''); }} className="text-th-text2 hover:text-th-text text-sm self-start">
                        ← {isZh ? '返回' : 'Back'}
                    </button>

                    <h2 className="text-xl font-bold text-th-text">{isZh ? '输入房间号' : 'Enter Room Code'}</h2>
                    <input
                        type="text"
                        value={joinCode}
                        onChange={e => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
                        placeholder={isZh ? '6位房间号' : '6-digit room code'}
                        className="w-full text-center text-3xl font-mono tracking-[0.5em] py-4 bg-th-surface border-2 border-th-border rounded-xl text-th-text focus:border-indigo-500 focus:outline-none placeholder:text-th-text3 placeholder:text-lg placeholder:tracking-normal"
                        maxLength={6}
                        autoFocus
                    />
                    <button
                        onClick={handleJoinRoom}
                        disabled={loading || joinCode.trim().length < 4}
                        className="w-full py-4 bg-indigo-600 text-white rounded-xl text-lg font-bold hover:bg-indigo-500 disabled:opacity-50 transition-colors shadow-lg"
                    >
                        {loading
                            ? (isZh ? '加入中...' : 'Joining...')
                            : (isZh ? '🚪 加入房间' : '🚪 Join Room')}
                    </button>
                </div>
            )}
        </div>
    );
}
