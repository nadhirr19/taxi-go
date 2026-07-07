import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ar, type Messages, type TranslationTree } from '@/i18n/locales/ar';
import { fr } from '@/i18n/locales/fr';

/**
 * Lightweight i18n. Two languages only: Tunisian Arabic (Darija, default, RTL)
 * and French (LTR). Switching is instant (React state) and persisted to
 * localStorage. Direction is applied to <html> so the layout flips correctly.
 */

export type Locale = 'ar' | 'fr';
type Direction = 'rtl' | 'ltr';

const LOCALES: Record<Locale, { dir: Direction; messages: Messages }> = {
  ar: { dir: 'rtl', messages: ar },
  fr: { dir: 'ltr', messages: fr },
};

const DEFAULT_LOCALE: Locale = 'ar';
const STORAGE_KEY = 'taxigo.locale';

type LeafPaths<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : LeafPaths<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type TranslationKey = LeafPaths<TranslationTree>;

function lookup(messages: Messages, key: string): string {
  const value = key
    .split('.')
    .reduce<unknown>((acc, part) => (acc as Record<string, unknown>)?.[part], messages);
  return typeof value === 'string' ? value : key;
}

interface I18nContextValue {
  locale: Locale;
  dir: Direction;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function getInitialLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'ar' || stored === 'fr') return stored;
  return DEFAULT_LOCALE;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(getInitialLocale);
  const { dir, messages } = LOCALES[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    window.localStorage.setItem(STORAGE_KEY, locale);
  }, [locale, dir]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      dir,
      setLocale: setLocaleState,
      t: (key) => lookup(messages, key),
    }),
    [locale, dir, messages],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within an I18nProvider');
  return ctx;
}
