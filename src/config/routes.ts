/**
 * Central route table. Each of the three apps (customer, driver, admin) owns a
 * fully separate path space so no role can reach another's pages.
 */
export const ROUTES = {
  customer: {
    root: '/',
    login: '/login',
    register: '/register',
    home: '/home',
    rides: '/rides', // active ride status; append `/:id`
    ride: '/rides', // ride status detail base
    activity: '/history', // ride history
    favorites: '/favorites',
    profile: '/profile',
    settings: '/settings',
    notifications: '/notifications',
    scheduled: '/scheduled',
    chat: '/chat', // append `/:id`
  },

  driver: {
    root: '/driver',
    login: '/driver/login',
    register: '/driver/register',
    pending: '/driver/pending',
    home: '/driver/home',
    active: '/driver/active',
    notifications: '/driver/notifications',
    trips: '/driver/trips',
    earnings: '/driver/earnings',
    chat: '/driver/chat', // append `/:id`
  },

  admin: {
    root: '/admin',
    login: '/admin/login',
    dashboard: '/admin/dashboard',
    drivers: '/admin/drivers',
    customers: '/admin/customers',
    rides: '/admin/rides',
    commission: '/admin/commission',
    cancellations: '/admin/cancellations',
    analytics: '/admin/analytics',
    pricing: '/admin/pricing',
    chats: '/admin/chats',
    reports: '/admin/reports',
    settings: '/admin/settings',
    notifications: '/admin/notifications',
  },
} as const;

/** Landing route for a given role — used by guards to bounce misrouted users. */
export function roleHome(role: string): string {
  if (role === 'driver') return ROUTES.driver.home;
  if (role === 'admin' || role === 'super_admin') return ROUTES.admin.dashboard;
  return ROUTES.customer.home;
}
