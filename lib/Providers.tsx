'use client';

import type { ReactNode } from 'react';
import { ThemeProvider } from './ThemeContext';
import { I18nProvider } from './I18nContext';
import AuthProvider from '@/components/AuthProvider';

export function Providers({ children }: { children: ReactNode }) {
    return (
        <AuthProvider>
            <ThemeProvider>
                <I18nProvider>{children}</I18nProvider>
            </ThemeProvider>
        </AuthProvider>
    );
}
