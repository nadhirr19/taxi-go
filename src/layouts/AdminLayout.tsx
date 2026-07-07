import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/hooks/useAuth';
import { useI18n, type TranslationKey } from '@/i18n/I18nContext';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/utils/cn';

interface NavItem {
  to: string;
  labelKey: TranslationKey;
  icon: string;
}

const NAV: NavItem[] = [
  { to: ROUTES.admin.dashboard, labelKey: 'admin.dashboard', icon: '▦' },
  { to: ROUTES.admin.drivers, labelKey: 'adminDrivers.title', icon: '⛊' },
  { to: ROUTES.admin.customers, labelKey: 'adminCustomers.title', icon: '☺' },
  { to: ROUTES.admin.rides, labelKey: 'admin.rides', icon: '🚕' },
  { to: ROUTES.admin.pricing, labelKey: 'pricing.title', icon: '＄' },
  { to: ROUTES.admin.commission, labelKey: 'commission.title', icon: '％' },
  { to: ROUTES.admin.cancellations, labelKey: 'adminCancellations.title', icon: '⚠' },
  { to: ROUTES.admin.analytics, labelKey: 'analytics.title', icon: '📊' },
  { to: ROUTES.admin.chats, labelKey: 'adminChat.title', icon: '💬' },
];

/**
 * Admin shell. A persistent sidebar on desktop/tablet collapses to a top strip
 * on small screens. Admin is desktop-first but stays usable on a phone.
 */
export function AdminLayout() {
  const { t } = useI18n();
  const { signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const qc = useQueryClient();

  async function handleSignOut() {
    await signOut();
    qc.clear();
    navigate(ROUTES.admin.login, { replace: true });
  }

  return (
    <div className="min-h-dvh bg-surface text-ink sm:flex">
      <aside className="border-b border-border bg-card sm:w-60 sm:border-b-0 sm:border-e">
        <div className="flex items-center justify-between p-4 sm:block">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-brand-fg">
              ⬤
            </span>
            <span className="font-display text-lg font-bold">{t('common.appName')}</span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="grid h-9 w-9 place-items-center rounded-xl border border-border text-ink sm:hidden"
          >
            {theme === 'dark' ? '☾' : '☀'}
          </button>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 sm:mt-4 sm:flex-col sm:gap-1 sm:overflow-visible">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm transition-colors',
                  isActive ? 'bg-brand text-brand-fg' : 'text-muted hover:bg-surface hover:text-ink',
                )
              }
            >
              <span>{item.icon}</span>
              <span>{t(item.labelKey)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="hidden p-3 sm:mt-auto sm:block">
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full rounded-xl border border-border px-3 py-2.5 text-start text-sm text-danger hover:bg-surface"
          >
            {t('auth.signOut')}
          </button>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-screen-lg flex-1 p-5 sm:p-8">
        <Outlet />
      </main>
    </div>
  );
}
