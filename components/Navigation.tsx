'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signIn, signOut } from 'next-auth/react';
import { useTheme, type Theme } from '@/lib/ThemeContext';
import { useI18n } from '@/lib/I18nContext';
import type { TranslationKey } from '@/lib/translations';

const games: { nameKey: TranslationKey; path: string; icon: string }[] = [
    { nameKey: 'home', path: '/', icon: '🏠' },
    { nameKey: 'chess', path: '/chess', icon: '♔' },
    { nameKey: 'xiangqi', path: '/xiangqi', icon: '🀄' },
    { nameKey: 'shogi', path: '/shogi', icon: '☗' },
    { nameKey: 'gomoku', path: '/gomoku', icon: '⚫' },
    { nameKey: 'go', path: '/go', icon: '⚪' },
    { nameKey: 'chineseCheckers', path: '/chinese-checkers', icon: '🔴' },
    { nameKey: 'morris', path: '/morris', icon: '⭕' },
    { nameKey: 'jungle', path: '/jungle', icon: '🦁' },
    { nameKey: 'junqi', path: '/junqi', icon: '🎖️' },
    { nameKey: 'fanorona', path: '/fanorona', icon: '◆' },
];

const themeOrder: Theme[] = ['light', 'dark', 'system'];
const themeIcons: Record<Theme, string> = { light: '☀️', dark: '🌙', system: '🖥️' };

export default function Navigation() {
    const [isOpen, setIsOpen] = useState(false);
    const pathname = usePathname();
    const { theme, setTheme } = useTheme();
    const { locale, setLocale, t } = useI18n();
    const { data: session } = useSession();
    const isZh = locale === 'zh';

    const cycleTheme = () => {
        const next = themeOrder[(themeOrder.indexOf(theme) + 1) % 3];
        setTheme(next);
    };

    const toggleLang = () => setLocale(locale === 'en' ? 'zh' : 'en');

    return (
        <>
            <nav className="bg-th-elevated text-th-text px-4 py-3 flex items-center justify-between shadow-lg z-50 relative border-b border-th-border">
                <Link href="/" className="text-xl font-bold tracking-tight flex items-center gap-2">
                    <span>🎮</span>
                    <span className="hidden sm:inline">{t('boardGames')}</span>
                    <span className="sm:hidden">{t('games')}</span>
                </Link>

                <div className="hidden lg:flex gap-1">
                    {games.map(game => (
                        <Link
                            key={game.path}
                            href={game.path}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${pathname === game.path
                                ? 'bg-indigo-600 text-white'
                                : 'text-th-text2 hover:bg-th-surface hover:text-th-text'
                                }`}
                        >
                            {game.icon} {t(game.nameKey)}
                        </Link>
                    ))}
                    <Link
                        href="/play"
                        className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${pathname.startsWith('/play')
                            ? 'bg-indigo-600 text-white'
                            : 'text-indigo-400 hover:bg-th-surface hover:text-indigo-300'
                            }`}
                    >
                        🎮 {isZh ? '在线' : 'Online'}
                    </Link>
                </div>

                <div className="flex items-center gap-1">
                    {/* Online Play (mobile-visible) */}
                    <Link
                        href="/play"
                        className={`lg:hidden p-2 rounded-lg text-sm font-bold transition-colors ${pathname.startsWith('/play')
                            ? 'text-indigo-400'
                            : 'text-th-text2 hover:text-indigo-400'
                            }`}
                        aria-label="Online Play"
                    >
                        🎮
                    </Link>

                    {/* User avatar / sign-in */}
                    {session?.user ? (
                        <button
                            onClick={() => signOut()}
                            className="p-1 rounded-lg hover:bg-th-surface transition-colors"
                            title={isZh ? '退出登录' : 'Sign out'}
                        >
                            {session.user.image ? (
                                <img src={session.user.image} alt="" className="w-7 h-7 rounded-full" />
                            ) : (
                                <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-bold">
                                    {session.user.name?.charAt(0) || '?'}
                                </div>
                            )}
                        </button>
                    ) : (
                        <button
                            onClick={() => signIn('google')}
                            className="p-2 rounded-lg text-th-text2 hover:bg-th-surface hover:text-th-text transition-colors text-sm"
                            title={isZh ? '登录' : 'Sign in'}
                        >
                            👤
                        </button>
                    )}

                    {/* Theme toggle */}
                    <button
                        onClick={cycleTheme}
                        className="p-2 rounded-lg text-th-text2 hover:bg-th-surface hover:text-th-text transition-colors text-sm"
                        aria-label={`Theme: ${t(theme as TranslationKey)}`}
                        title={`${t(theme as TranslationKey)}`}
                    >
                        {themeIcons[theme]}
                    </button>

                    {/* Language toggle */}
                    <button
                        onClick={toggleLang}
                        className="p-2 rounded-lg text-th-text2 hover:bg-th-surface hover:text-th-text transition-colors text-sm font-semibold min-w-[36px]"
                        aria-label={locale === 'en' ? 'Switch to Chinese' : 'Switch to English'}
                    >
                        {locale === 'en' ? '中' : 'EN'}
                    </button>

                    {/* Mobile hamburger */}
                    <button
                        className="lg:hidden p-2 rounded-lg hover:bg-th-surface transition-colors"
                        onClick={() => setIsOpen(!isOpen)}
                        aria-label="Toggle menu"
                    >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            {isOpen ? (
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            ) : (
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            )}
                        </svg>
                    </button>
                </div>
            </nav>

            {/* Mobile drawer overlay */}
            {isOpen && (
                <div className="lg:hidden fixed inset-0 z-40" onClick={() => setIsOpen(false)}>
                    <div className="absolute inset-0 bg-black/50" />
                    <div
                        className="absolute right-0 top-0 h-full w-64 bg-th-elevated shadow-xl pt-16"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex flex-col py-2">
                            {games.map(game => (
                                <Link
                                    key={game.path}
                                    href={game.path}
                                    className={`px-6 py-3 text-base font-medium transition-colors ${pathname === game.path
                                        ? 'bg-indigo-600 text-white'
                                        : 'text-th-text2 hover:bg-th-surface hover:text-th-text'
                                        }`}
                                    onClick={() => setIsOpen(false)}
                                >
                                    <span className="mr-3">{game.icon}</span>
                                    {t(game.nameKey)}
                                </Link>
                            ))}
                            <Link
                                href="/play"
                                className={`px-6 py-3 text-base font-bold transition-colors ${pathname.startsWith('/play')
                                    ? 'bg-indigo-600 text-white'
                                    : 'text-indigo-400 hover:bg-th-surface'
                                    }`}
                                onClick={() => setIsOpen(false)}
                            >
                                <span className="mr-3">🎮</span>
                                {isZh ? '在线对弈' : 'Online Play'}
                            </Link>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
