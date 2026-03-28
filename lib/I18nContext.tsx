'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { translations, type Locale, type TranslationKey } from './translations';

interface I18nContextValue {
    locale: Locale;
    setLocale: (l: Locale) => void;
    t: (key: TranslationKey, ...args: (string | number)[]) => string;
}

const I18nContext = createContext<I18nContextValue>({
    locale: 'en',
    setLocale: () => { },
    t: (key) => key,
});

export function useI18n() {
    return useContext(I18nContext);
}

export function I18nProvider({ children }: { children: ReactNode }) {
    const [locale, setLocaleState] = useState<Locale>('en');

    useEffect(() => {
        const stored = localStorage.getItem('locale') as Locale | null;
        if (stored && (stored === 'en' || stored === 'zh')) {
            setLocaleState(stored);
        }
    }, []);

    const setLocale = (l: Locale) => {
        setLocaleState(l);
        localStorage.setItem('locale', l);
        document.documentElement.lang = l === 'zh' ? 'zh-CN' : 'en';
    };

    const t = useCallback(
        (key: TranslationKey, ...args: (string | number)[]): string => {
            let val: string = translations[locale]?.[key] ?? key;
            args.forEach((arg, i) => {
                val = val.replace(`{${i}}`, String(arg));
            });
            return val;
        },
        [locale],
    );

    return <I18nContext.Provider value={{ locale, setLocale, t }}>{children}</I18nContext.Provider>;
}
