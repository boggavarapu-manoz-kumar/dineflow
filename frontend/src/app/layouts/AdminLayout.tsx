import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  ChefHat,
  ChevronRight,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Tag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useTenantBranch } from '@/app/providers/TenantBranchProvider';
import { useNotificationCenter } from '@/features/notifications/NotificationCenterContext';
import { PERMISSIONS } from '@/lib/permissions/rbac';
import { StatusBadge } from '@/components/shared/FeedbackStates';
import { BrandMark } from '@/components/layout/SiteHeader';
import { cn } from '@/design-system/cn';

interface NavEntry {
  to: string;
  label: string;
  icon: React.ReactNode;
  permissions?: string[];
}

const ADMIN_NAV: NavEntry[] = [
  { to: '/admin/dashboard', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4 shrink-0" /> },
  {
    to: '/admin/orders',
    label: 'Orders & Waiters',
    icon: <ChefHat className="h-4 w-4 shrink-0" />,
    permissions: [PERMISSIONS.ORDER_VIEW, PERMISSIONS.ORDER_MANAGE, PERMISSIONS.WAITER_VIEW],
  },
  {
    to: '/admin/menu',
    label: 'Menu & Categories',
    icon: <UtensilsCrossed className="h-4 w-4 shrink-0" />,
    permissions: [PERMISSIONS.MENU_VIEW, PERMISSIONS.MENU_MANAGE],
  },
  {
    to: '/admin/billing',
    label: 'Bills & Invoices',
    icon: <Receipt className="h-4 w-4 shrink-0" />,
    permissions: [PERMISSIONS.BILL_VIEW, PERMISSIONS.INVOICE_VIEW],
  },
  {
    to: '/admin/payments',
    label: 'Payments & Refunds',
    icon: <CreditCard className="h-4 w-4 shrink-0" />,
    permissions: [PERMISSIONS.PAYMENT_VIEW, PERMISSIONS.PAYMENT_PROCESS],
  },
  {
    to: '/admin/promotions',
    label: 'Promotions',
    icon: <Tag className="h-4 w-4 shrink-0" />,
    permissions: [PERMISSIONS.PROMOTION_VIEW, PERMISSIONS.PROMOTION_MANAGE],
  },
  {
    to: '/admin/reports',
    label: 'Reports',
    icon: <BarChart3 className="h-4 w-4 shrink-0" />,
    permissions: [PERMISSIONS.REPORT_FINANCIAL_VIEW],
  },
];

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Overview',
  orders: 'Orders & Waiters',
  menu: 'Menu & Categories',
  billing: 'Bills & Invoices',
  payments: 'Payments & Refunds',
  promotions: 'Promotions',
  reports: 'Financial Reports',
};

export const AdminLayout: React.FC = () => {
  const { user, logout, hasAnyPermission } = useAuth();
  const { tenantId, branchId } = useTenantBranch();
  const { notifications, unreadCount, connectionState, markAsRead, markAllRead } = useNotificationCenter();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const visibleNav = ADMIN_NAV.filter(
    (item) => !item.permissions || hasAnyPermission(item.permissions)
  );

  const currentSegment = location.pathname.split('/').filter(Boolean)[1] || 'dashboard';
  const currentBreadcrumb = ROUTE_LABELS[currentSegment] || 'Workspace';

  const canWaiter = hasAnyPermission([PERMISSIONS.WAITER_VIEW, PERMISSIONS.ORDER_VIEW]);
  const canKitchen = hasAnyPermission([PERMISSIONS.KITCHEN_VIEW, PERMISSIONS.ORDER_MANAGE]);

  return (
    <div className="min-h-screen bg-[var(--df-bg-ivory)] flex flex-col lg:flex-row">
      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Hotel administration sidebar"
        className={cn(
          'hidden lg:flex flex-col justify-between bg-[var(--df-bg-near-black)] text-[var(--df-ink-on-dark)] p-4 shrink-0 transition-[width] duration-[var(--df-duration-base)]',
          collapsed ? 'w-[76px]' : 'w-64'
        )}
      >
        <div>
          <div className="flex items-center justify-between gap-2 px-1">
            {!collapsed && <BrandMark tone="dark" />}
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="h-9 w-9 rounded-[var(--df-radius-sm)] bg-white/8 hover:bg-white/15 flex items-center justify-center text-white/80 cursor-pointer shrink-0"
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>

          <nav aria-label="Hotel administration" className="mt-7 space-y-1">
            {visibleNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-[var(--df-radius-sm)] text-sm font-medium transition-colors',
                    collapsed && 'justify-center px-0',
                    isActive
                      ? 'bg-[var(--df-accent)] text-white'
                      : 'text-white/75 hover:bg-white/8 hover:text-white'
                  )
                }
              >
                {item.icon}
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            ))}
          </nav>

          {!collapsed && (canWaiter || canKitchen) && (
            <div className="mt-6 pt-5 border-t border-white/10 space-y-1">
              <p className="px-3 df-type-label text-white/40 mb-2">Live Floor</p>
              {canWaiter && (
                <Link
                  to="/waiter/dashboard"
                  className="flex items-center gap-2.5 px-3 py-2 rounded-[var(--df-radius-sm)] text-xs text-white/70 hover:bg-white/8 hover:text-white"
                >
                  Waiter Operations
                </Link>
              )}
              {canKitchen && (
                <Link
                  to="/kitchen/kds"
                  className="flex items-center gap-2.5 px-3 py-2 rounded-[var(--df-radius-sm)] text-xs text-white/70 hover:bg-white/8 hover:text-white"
                >
                  Kitchen Display (KDS)
                </Link>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={logout}
          aria-label="Sign Out"
          className={cn(
            'mt-6 h-10 rounded-[var(--df-radius-pill)] bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer',
            collapsed ? 'w-10 mx-auto px-0' : 'w-full px-4'
          )}
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden h-16 px-4 bg-[var(--df-bg-near-black)] text-white flex items-center justify-between">
        <BrandMark tone="dark" />
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Close admin menu' : 'Open admin menu'}
          className="h-11 w-11 rounded-[var(--df-radius-sm)] border border-white/15 flex items-center justify-center cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-[var(--df-bg-near-black)] text-white p-4 border-b border-white/10 space-y-1">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--df-radius-sm)] text-sm font-medium',
                  isActive ? 'bg-[var(--df-accent)] text-white' : 'text-white/80'
                )
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
          <button
            type="button"
            onClick={logout}
            className="mt-3 w-full h-10 rounded-[var(--df-radius-pill)] bg-white/10 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      )}

      {/* Main Column with Top Bar & Breadcrumbs */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-[var(--df-bg-ivory)]/95 backdrop-blur-md border-b border-[var(--df-border-subtle)] px-5 sm:px-8 flex items-center justify-between gap-4">
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[var(--df-ink-muted)] min-w-0">
            <Link to="/admin/dashboard" className="hover:text-[var(--df-ink-primary)] truncate">
              Hotel Admin
            </Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" />
            <span className="font-semibold text-[var(--df-ink-primary)] truncate">
              {currentBreadcrumb}
            </span>
          </nav>

          {/* Right Controls: Branch Badge, Notification Center, Profile */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-[var(--df-radius-pill)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] text-xs text-[var(--df-ink-secondary)]">
              <Building2 className="h-3.5 w-3.5 text-[var(--df-accent)]" />
              <span>{branchId ? 'Branch Scoped' : tenantId ? 'All Authorized Branches' : 'No Branch Assigned'}</span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((v) => !v)}
                aria-label="Open notifications"
                aria-expanded={notificationsOpen}
                className="relative h-9 w-9 rounded-full bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] flex items-center justify-center text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)] cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[var(--df-accent)] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notificationsOpen && (
                <div
                  role="region"
                  aria-label="Notification center"
                  className="absolute right-0 mt-2 w-80 rounded-[var(--df-radius-md)] bg-[var(--df-bg-surface)] border border-[var(--df-border-strong)] shadow-[var(--df-shadow-md)] p-4 z-30"
                >
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--df-border-subtle)]">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold text-[var(--df-ink-primary)]">Notifications</p>
                      <StatusBadge tone={connectionState === 'CONNECTED' ? 'success' : 'neutral'}>
                        {connectionState === 'CONNECTED' ? 'Live' : 'Standby'}
                      </StatusBadge>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-[11px] font-medium text-[var(--df-accent)] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[var(--df-ink-muted)] mt-3">
                      No unread operational alerts. Live order, kitchen, and payment updates stream here automatically.
                    </p>
                  ) : (
                    <ul className="mt-2 max-h-64 overflow-y-auto divide-y divide-[var(--df-border-subtle)]">
                      {notifications.map((n) => (
                        <li key={n.id} className="py-2.5 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className={cn('text-xs', n.read ? 'text-[var(--df-ink-secondary)]' : 'font-semibold text-[var(--df-ink-primary)]')}>
                              {n.title}
                            </p>
                            <p className="text-[11px] text-[var(--df-ink-muted)] mt-0.5">{n.summary}</p>
                          </div>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => markAsRead(n.id)}
                              className="text-[10px] font-mono text-[var(--df-accent)] shrink-0 cursor-pointer"
                            >
                              Read
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="hidden md:flex items-center gap-2 pl-2 border-l border-[var(--df-border-subtle)]">
              <div className="text-right">
                <p className="text-xs font-semibold text-[var(--df-ink-primary)] leading-tight">
                  {user?.fullName || user?.email}
                </p>
                <StatusBadge tone="neutral" className="mt-0.5 text-[10px]">
                  {user?.role}
                </StatusBadge>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
