import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutGrid,
  Tag,
  Wallet,
  BarChart3,
  ConciergeBell,
  ChefHat,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Badge } from '@/components/ui/Card';
import { cn } from '@/lib/utils';

interface SidebarItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  visible: boolean;
}

export const AdminWorkspaceLayout: React.FC<{
  title?: string;
  children: React.ReactNode;
}> = ({ title, children }) => {
  const { user, hasPermission } = useAuth();
  const location = useLocation();
  const role = user?.role?.toUpperCase() || '';
  const isManagerOrAdmin = ['HOTEL_OWNER', 'HOTEL_ADMIN', 'BRANCH_MANAGER'].includes(role);
  const canViewFinance =
    isManagerOrAdmin ||
    role === 'CASHIER' ||
    role === 'SUPER_ADMIN' ||
    (role === 'WAITER' && (hasPermission('BILL_COLLECT_PAYMENT') || hasPermission('PAYMENT_PROCESS')));

  const navItems: SidebarItem[] = [
    {
      to: '/admin/menu',
      label: 'Menu Catalog',
      icon: <LayoutGrid className="w-4 h-4" />,
      visible: isManagerOrAdmin,
    },
    {
      to: '/admin/promotions',
      label: 'Promotions',
      icon: <Tag className="w-4 h-4" />,
      visible: isManagerOrAdmin,
    },
    {
      to: '/admin/finance',
      label: 'Finance & Billing',
      icon: <Wallet className="w-4 h-4" />,
      visible: canViewFinance,
    },
    {
      to: '/admin/reports',
      label: 'Analytics & Reports',
      icon: <BarChart3 className="w-4 h-4" />,
      visible: isManagerOrAdmin,
    },
    {
      to: '/waiter/dashboard',
      label: 'Waiter Live Ops',
      icon: <ConciergeBell className="w-4 h-4" />,
      visible: isManagerOrAdmin || role === 'WAITER',
    },
    {
      to: '/kitchen/kds',
      label: 'Kitchen KDS',
      icon: <ChefHat className="w-4 h-4" />,
      visible: isManagerOrAdmin || role === 'KITCHEN_STAFF',
    },
    {
      to: '/super-admin/dashboard',
      label: 'Platform Control',
      icon: <ShieldCheck className="w-4 h-4" />,
      visible: role === 'SUPER_ADMIN',
    },
  ].filter((item) => item.visible);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAF8F3] flex">
      {/* Compact SaaS Sidebar (Desktop) */}
      <aside
        aria-label="Workspace navigation"
        className="hidden lg:flex lg:flex-col w-60 shrink-0 border-r border-[#EAE6DC] bg-white px-3 py-5"
      >
        <div className="px-3 pb-4 mb-3 border-b border-[#EAE6DC]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#848890]">Active Workspace</p>
          <p className="text-sm font-bold text-[#141518] truncate mt-1">{user?.fullName || 'Hospitality Staff'}</p>
          <Badge variant="gold" className="mt-2 text-[10px]">
            {role.replace('_', ' ')}
          </Badge>
        </div>

        <nav className="space-y-1 flex-1">
          {navItems.map((item) => {
            const active =
              location.pathname === item.to ||
              (item.to === '/admin/menu' && location.pathname === '/admin/dashboard');
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors',
                  active
                    ? 'bg-[#FEF6D8] text-[#141518] font-semibold border border-[#F5DC82]/70'
                    : 'text-[#575B63] hover:text-[#141518] hover:bg-[#FAF8F3]'
                )}
              >
                <span className={active ? 'text-[#B48200]' : 'text-[#848890]'}>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0">
        {title && (
          <div className="border-b border-[#EAE6DC] bg-white/70 px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-2 text-xs text-[#848890]">
            <span>DineFlow Workspace</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="font-semibold text-[#141518]">{title}</span>
          </div>
        )}
        <div>{children}</div>
      </div>
    </div>
  );
};
