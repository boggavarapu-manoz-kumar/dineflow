import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PublicLayout } from '@/app/layouts/PublicLayout';
import { ProtectedRoute } from './RouteGuards';
import { WorkspacePlaceholder } from './WorkspacePlaceholder';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/features/auth/LoginPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import {
  AccessDeniedPage,
  SessionExpiredPage,
  UnauthorizedPage,
} from '@/features/auth/AuthStatusPages';
import { PageSkeleton } from '@/components/shared/FeedbackStates';
import { PERMISSIONS, ROLES } from '@/lib/permissions/rbac';

// Route-level code splitting: visitors on `/` never download customer, staff, kitchen, admin, or platform workspaces
const CustomerSessionProvider = lazy(() =>
  import('@/features/customer/CustomerSessionContext').then((m) => ({ default: m.CustomerSessionProvider }))
);
const CustomerEntryPage = lazy(() =>
  import('@/features/customer/CustomerEntryPage').then((m) => ({ default: m.CustomerEntryPage }))
);
const BusinessRegistrationPage = lazy(() =>
  import('@/features/onboarding/BusinessRegistrationPage').then((m) => ({ default: m.BusinessRegistrationPage }))
);

const AdminLayout = lazy(() => import('@/app/layouts/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const CustomerLayout = lazy(() => import('@/app/layouts/CustomerLayout').then((m) => ({ default: m.CustomerLayout })));
const WaiterLayout = lazy(() => import('@/app/layouts/WaiterLayout').then((m) => ({ default: m.WaiterLayout })));
const KitchenLayout = lazy(() => import('@/app/layouts/KitchenLayout').then((m) => ({ default: m.KitchenLayout })));
const PlatformLayout = lazy(() => import('@/app/layouts/PlatformLayout').then((m) => ({ default: m.PlatformLayout })));

const CustomerMenuPage = lazy(() => import('@/features/customer/CustomerMenuPage').then((m) => ({ default: m.CustomerMenuPage })));
const CustomerCartPage = lazy(() => import('@/features/customer/CustomerCartPage').then((m) => ({ default: m.CustomerCartPage })));
const CustomerOrdersPage = lazy(() => import('@/features/customer/CustomerOrdersPage').then((m) => ({ default: m.CustomerOrdersPage })));
const CustomerOrderTrackingPage = lazy(() =>
  import('@/features/customer/CustomerOrderTrackingPage').then((m) => ({ default: m.CustomerOrderTrackingPage }))
);

const WaiterDashboardPage = lazy(() => import('@/features/staff/WaiterDashboardPage').then((m) => ({ default: m.WaiterDashboardPage })));
const AdminOrdersDispatchPage = lazy(() => import('@/features/staff/AdminOrdersDispatchPage').then((m) => ({ default: m.AdminOrdersDispatchPage })));
const KitchenDisplayPage = lazy(() => import('@/features/kitchen/KitchenDisplayPage').then((m) => ({ default: m.KitchenDisplayPage })));

const AdminDashboardPage = lazy(() => import('@/features/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const MenuManagementPage = lazy(() => import('@/features/menu/MenuManagementPage').then((m) => ({ default: m.MenuManagementPage })));
const BillingAndInvoicesPage = lazy(() => import('@/features/billing/BillingAndInvoicesPage').then((m) => ({ default: m.BillingAndInvoicesPage })));
const PaymentsAndRefundsPage = lazy(() => import('@/features/billing/PaymentsAndRefundsPage').then((m) => ({ default: m.PaymentsAndRefundsPage })));
const FinancialReportsPage = lazy(() => import('@/features/reports/FinancialReportsPage').then((m) => ({ default: m.FinancialReportsPage })));

const PlatformDashboardPage = lazy(() => import('@/features/platform/PlatformDashboardPage').then((m) => ({ default: m.PlatformDashboardPage })));
const PlatformLocksPage = lazy(() => import('@/features/platform/PlatformLocksPage').then((m) => ({ default: m.PlatformLocksPage })));

const RouteFallback: React.FC = () => (
  <div className="min-h-screen bg-[var(--df-bg-ivory)] p-8 max-w-4xl mx-auto">
    <PageSkeleton rows={3} />
  </div>
);

export const AppRoutes: React.FC = () => (
  <Suspense fallback={<RouteFallback />}>
    <Routes>
      {/* Preserved Public Marketing Homepage (Phases 01–07) */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
      </Route>

      {/* Authentication & Business Onboarding Routes */}
      <Route path="/get-started" element={<BusinessRegistrationPage />} />
      <Route path="/register" element={<BusinessRegistrationPage />} />
      <Route path="/auth/login" element={<LoginPage />} />
      <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
      <Route path="/auth/session-expired" element={<SessionExpiredPage />} />
      <Route path="/auth/unauthorized" element={<UnauthorizedPage />} />
      <Route path="/auth/access-denied" element={<AccessDeniedPage />} />

      {/* Customer QR Ordering Shell */}
      <Route
        path="/customer"
        element={
          <CustomerSessionProvider>
            <CustomerLayout />
          </CustomerSessionProvider>
        }
      >
        <Route path="entry" element={<CustomerEntryPage />} />
        <Route path="menu" element={<CustomerMenuPage />} />
        <Route path="cart" element={<CustomerCartPage />} />
        <Route path="orders" element={<CustomerOrdersPage />} />
        <Route path="orders/:orderId" element={<CustomerOrderTrackingPage />} />
        <Route index element={<Navigate to="/customer/entry" replace />} />
      </Route>

      {/* Waiter Operations Shell */}
      <Route
        path="/waiter"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.WAITER, ROLES.BRANCH_MANAGER, ROLES.HOTEL_ADMIN, ROLES.HOTEL_OWNER]}
            requiredPermissions={[PERMISSIONS.WAITER_VIEW, PERMISSIONS.ORDER_VIEW]}
          >
            <WaiterLayout />
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<WaiterDashboardPage />} />
        <Route index element={<Navigate to="/waiter/dashboard" replace />} />
      </Route>

      {/* Kitchen Display System Shell */}
      <Route
        path="/kitchen"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.KITCHEN_STAFF, ROLES.BRANCH_MANAGER, ROLES.HOTEL_ADMIN, ROLES.HOTEL_OWNER]}
            requiredPermissions={[PERMISSIONS.KITCHEN_VIEW, PERMISSIONS.ORDER_MANAGE]}
          >
            <KitchenLayout />
          </ProtectedRoute>
        }
      >
        <Route path="kds" element={<KitchenDisplayPage />} />
        <Route index element={<Navigate to="/kitchen/kds" replace />} />
      </Route>

      {/* Hotel Administration & Cashier Shell */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.CASHIER, ROLES.BRANCH_MANAGER, ROLES.HOTEL_ADMIN, ROLES.HOTEL_OWNER]}
          >
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="menu" element={<MenuManagementPage />} />
        <Route path="orders" element={<AdminOrdersDispatchPage />} />
        <Route path="billing" element={<BillingAndInvoicesPage />} />
        <Route path="payments" element={<PaymentsAndRefundsPage />} />
        <Route
          path="promotions"
          element={
            <WorkspacePlaceholder
              moduleName="Promotions & Coupons"
              phaseNote="Campaign management, redemption tracking, and analytics."
              endpoints={['GET/POST /api/v1/promotions', 'GET /api/v1/promotions/analytics']}
            />
          }
        />
        <Route path="reports" element={<FinancialReportsPage />} />
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
      </Route>

      {/* Platform Administration Shell (Super Admin / Platform Support) */}
      <Route
        path="/platform"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.SUPER_ADMIN, ROLES.PLATFORM_SUPPORT]}
            requiredPermissions={[PERMISSIONS.PLATFORM_MANAGE]}
          >
            <PlatformLayout />
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<PlatformDashboardPage />} />
        <Route path="locks" element={<PlatformLocksPage />} />
        <Route index element={<Navigate to="/platform/dashboard" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </Suspense>
);

export const AppRouter: React.FC = () => (
  <BrowserRouter>
    <AppRoutes />
  </BrowserRouter>
);
