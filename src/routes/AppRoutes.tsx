import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { CustomerLayout } from '@/layouts/CustomerLayout';
import { AdminLayout } from '@/layouts/AdminLayout';
import { CustomerRoute, DriverRoute, AdminRoute } from '@/routes/guards';
import { DriverApprovalGate } from '@/pages/driver/DriverApprovalGate';
import { FullScreenLoader } from '@/components/ui/FullScreenLoader';
import { ROUTES } from '@/config/routes';

// Customer app
const CustomerLogin = lazy(() => import('@/pages/customer/CustomerLoginPage'));
const CustomerRegister = lazy(() => import('@/pages/customer/CustomerRegisterPage'));
const CustomerHome = lazy(() => import('@/pages/customer/CustomerHomePage'));
const CustomerActivity = lazy(() => import('@/pages/customer/CustomerActivityPage'));
const CustomerFavorites = lazy(() => import('@/pages/customer/CustomerFavoritesPage'));
const CustomerProfile = lazy(() => import('@/pages/customer/CustomerProfilePage'));
const CustomerSettings = lazy(() => import('@/pages/customer/CustomerSettingsPage'));
const CustomerRideStatus = lazy(() => import('@/pages/customer/CustomerRideStatusPage'));
const CustomerNotifications = lazy(() => import('@/pages/customer/CustomerNotificationsPage'));
const CustomerScheduled = lazy(() => import('@/pages/customer/CustomerScheduledPage'));
const ChatPage = lazy(() => import('@/pages/shared/ChatPage'));

// Driver app
const DriverLogin = lazy(() => import('@/pages/driver/DriverLoginPage'));
const DriverRegister = lazy(() => import('@/pages/driver/DriverRegisterPage'));
const DriverPending = lazy(() => import('@/pages/driver/DriverPendingPage'));
const DriverHome = lazy(() => import('@/pages/driver/DriverHomePage'));
const DriverActiveRide = lazy(() => import('@/pages/driver/DriverActiveRidePage'));
const DriverNotifications = lazy(() => import('@/pages/driver/DriverNotificationsPage'));
const DriverTrips = lazy(() => import('@/pages/driver/DriverTripsPage'));
const DriverEarnings = lazy(() => import('@/pages/driver/DriverEarningsPage'));

// Admin app
const AdminLogin = lazy(() => import('@/pages/admin/AdminLoginPage'));
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboardPage'));
const AdminDrivers = lazy(() => import('@/pages/admin/AdminDriversPage'));
const AdminCustomers = lazy(() => import('@/pages/admin/AdminCustomersPage'));
const AdminPricing = lazy(() => import('@/pages/admin/AdminPriceManagementPage'));
const AdminChats = lazy(() => import('@/pages/admin/AdminChatsPage'));
const AdminRides = lazy(() => import('@/pages/admin/AdminRidesPage'));
const AdminCommission = lazy(() => import('@/pages/admin/AdminCommissionPage'));
const AdminCancellations = lazy(() => import('@/pages/admin/AdminCancellationsPage'));
const AdminAnalytics = lazy(() => import('@/pages/admin/AdminAnalyticsPage'));

export function AppRoutes() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <Routes>
        {/* ---------------- Customer app ---------------- */}
        <Route path={ROUTES.customer.login} element={<CustomerLogin />} />
        <Route path={ROUTES.customer.register} element={<CustomerRegister />} />
        <Route element={<CustomerRoute />}>
          <Route element={<CustomerLayout />}>
            <Route path={ROUTES.customer.home} element={<CustomerHome />} />
            <Route path={ROUTES.customer.activity} element={<CustomerActivity />} />
            <Route path={ROUTES.customer.favorites} element={<CustomerFavorites />} />
            <Route path={ROUTES.customer.profile} element={<CustomerProfile />} />
            <Route path={ROUTES.customer.settings} element={<CustomerSettings />} />
          </Route>
          <Route path={`${ROUTES.customer.ride}/:id`} element={<CustomerRideStatus />} />
          <Route path={ROUTES.customer.notifications} element={<CustomerNotifications />} />
          <Route path={ROUTES.customer.scheduled} element={<CustomerScheduled />} />
          <Route path={`${ROUTES.customer.chat}/:id`} element={<ChatPage />} />
        </Route>
        <Route path={ROUTES.customer.root} element={<Navigate to={ROUTES.customer.home} replace />} />

        {/* ---------------- Driver app ---------------- */}
        <Route path={ROUTES.driver.login} element={<DriverLogin />} />
        <Route path={ROUTES.driver.register} element={<DriverRegister />} />
        <Route element={<DriverRoute />}>
          <Route path={ROUTES.driver.pending} element={<DriverPending />} />
          <Route element={<DriverApprovalGate />}>
            <Route path={ROUTES.driver.home} element={<DriverHome />} />
            <Route path={ROUTES.driver.active} element={<DriverActiveRide />} />
            <Route path={ROUTES.driver.notifications} element={<DriverNotifications />} />
            <Route path={ROUTES.driver.trips} element={<DriverTrips />} />
            <Route path={ROUTES.driver.earnings} element={<DriverEarnings />} />
            <Route path={`${ROUTES.driver.chat}/:id`} element={<ChatPage />} />
          </Route>
        </Route>
        <Route path={ROUTES.driver.root} element={<Navigate to={ROUTES.driver.home} replace />} />

        {/* ---------------- Admin app ---------------- */}
        <Route path={ROUTES.admin.login} element={<AdminLogin />} />
        <Route element={<AdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route path={ROUTES.admin.dashboard} element={<AdminDashboard />} />
            <Route path={ROUTES.admin.drivers} element={<AdminDrivers />} />
            <Route path={ROUTES.admin.customers} element={<AdminCustomers />} />
            <Route path={ROUTES.admin.pricing} element={<AdminPricing />} />
            <Route path={ROUTES.admin.chats} element={<AdminChats />} />
            <Route path={ROUTES.admin.rides} element={<AdminRides />} />
            <Route path={ROUTES.admin.commission} element={<AdminCommission />} />
            <Route path={ROUTES.admin.cancellations} element={<AdminCancellations />} />
            <Route path={ROUTES.admin.analytics} element={<AdminAnalytics />} />
          </Route>
        </Route>
        <Route path={ROUTES.admin.root} element={<Navigate to={ROUTES.admin.dashboard} replace />} />

        <Route path="*" element={<Navigate to={ROUTES.customer.home} replace />} />
      </Routes>
    </Suspense>
  );
}
