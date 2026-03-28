'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Theme = 'light' | 'dark' | 'system';

interface ThemeContextValue {
    theme: Theme;
    setTheme: (t: Theme) => void;
    resolved: 'light' | 'dark';
}

const ThemeContext = createContext<ThemeContextValue>({
    theme: 'system',
    setTheme: () => { },
    resolved: 'dark',
});

export function useTheme() {
    return useContext(ThemeContext);
}

function getResolved(theme: Theme): 'light' | 'dark' {
    if (theme !== 'system') return theme;
    if (typeof window === 'undefined') return 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
    const [theme, setThemeState] = useState<Theme>('system');
    const [resolved, setResolved] = useState<'light' | 'dark'>('dark');

    // Read stored theme on mount
    useEffect(() => {
        const stored = localStorage.getItem('theme') as Theme | null;
        if (stored && ['light', 'dark', 'system'].includes(stored)) {
            setThemeState(stored);
        }
    }, []);

    // Apply theme class + track resolved
    useEffect(() => {
        const apply = () => {
            const r = getResolved(theme);
            setResolved(r);
            document.documentElement.classList.toggle('dark', r === 'dark');
        };
        apply();
        localStorage.setItem('theme', theme);

        if (theme === 'system') {
            const mq = window.matchMedia('(prefers-color-scheme: dark)');
            const handler = () => apply();
            mq.addEventListener('change', handler);
            return () => mq.removeEventListener('change', handler);
        }
    }, [theme]);

    const setTheme = (t: Theme) => setThemeState(t);

    return (
        <ThemeContext.Provider value={{ theme, setTheme, resolved }}>
            {children}
        </ThemeContext.Provider>
    );
}
