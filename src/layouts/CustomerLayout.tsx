import { NavLink, Outlet } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ROUTES } from '@/config/routes';
import { useI18n, type TranslationKey } from '@/i18n/I18nContext';
import { cn } from '@/utils/cn';

interface Tab {
  to: string;
  labelKey: TranslationKey;
  icon: string;
}

const TABS: Tab[] = [
  { to: ROUTES.customer.home, labelKey: 'nav.home', icon: '⌂' },
  { to: ROUTES.customer.activity, labelKey: 'nav.activity', icon: '≣' },
  { to: ROUTES.customer.favorites, labelKey: 'nav.favorites', icon: '★' },
  { to: ROUTES.customer.profile, labelKey: 'nav.profile', icon: '𖠋' },
];

/**
 * Shell for the customer app: renders the active screen and a fixed bottom tab
 * bar. Safe-area padding keeps the bar clear of the home indicator on phones.
 */
export function CustomerLayout() {
  const { t } = useI18n();

  return (
    <div className="min-h-dvh bg-surface">
      <div className="mx-auto max-w-screen-sm pb-24">
        <Outlet />
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 backdrop-blur"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="mx-auto flex max-w-screen-sm items-stretch justify-around">
          {TABS.map((tab) => (
            <li key={tab.to} className="flex-1">
              <NavLink
                to={tab.to}
                className={({ isActive }) =>
                  cn(
                    'relative flex flex-col items-center gap-1 py-2.5 text-xs transition-colors',
                    isActive ? 'text-brand' : 'text-muted hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="text-lg leading-none">{tab.icon}</span>
                    <span>{t(tab.labelKey)}</span>
                    {isActive && (
                      <motion.span
                        layoutId="customer-tab-underline"
                        className="absolute -top-px h-0.5 w-8 rounded-full bg-brand"
                      />
                    )}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
