import { type ReactNode } from 'react';
import { useTheme } from '@/contexts/ThemeContext';
import { useI18n, type Locale } from '@/i18n/I18nContext';
import { cn } from '@/utils/cn';

interface TopBarProps {
  title: string;
  className?: string;
  action?: ReactNode;
}

/** App header with theme and language quick-toggles (Darija ↔ French). */
export function TopBar({ title, className, action }: TopBarProps) {
  const { theme, toggleTheme } = useTheme();
  const { locale, setLocale } = useI18n();

  const nextLocale: Locale = locale === 'ar' ? 'fr' : 'ar';
  const buttonLabel = locale === 'ar' ? 'FR' : 'ع';

  return (
    <header className={cn('flex items-center justify-between gap-3 py-2', className)}>
      <h1 className="font-display text-xl font-bold text-ink">{title}</h1>
      <div className="flex items-center gap-2">
        {action}
        <button
          type="button"
          onClick={() => setLocale(nextLocale)}
          aria-label="Change language"
          className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-card text-sm font-semibold text-ink transition hover:bg-surface"
        >
          {buttonLabel}
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-card text-ink transition hover:bg-surface"
        >
          {theme === 'dark' ? '☾' : '☀'}
        </button>
      </div>
    </header>
  );
}
