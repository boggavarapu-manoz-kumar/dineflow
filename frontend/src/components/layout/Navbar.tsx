import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { UtensilsCrossed, ChevronRight, LogOut, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Card';
import { checkApiHealth } from '@/lib/apiClient';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout, hasPermission } = useAuth();
  const location = useLocation();
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    checkApiHealth().then((res) => {
      setApiOnline(res.success && res.data.status === 'UP');
    });
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const role = user?.role?.toUpperCase() || '';
  const isManagerOrAdmin = ['HOTEL_OWNER', 'HOTEL_ADMIN', 'BRANCH_MANAGER'].includes(role);
  const canViewWaiter = isManagerOrAdmin || role === 'WAITER';
  const canViewKitchen = isManagerOrAdmin || role === 'KITCHEN_STAFF';
  const canViewFinance =
    isManagerOrAdmin ||
    role === 'CASHIER' ||
    role === 'SUPER_ADMIN' ||
    (role === 'WAITER' && (hasPermission('BILL_COLLECT_PAYMENT') || hasPermission('PAYMENT_PROCESS')));

  const navLinkClass = (path: string) =>
    cn(
      'px-3 py-1.5 rounded-full text-sm font-medium transition-colors',
      location.pathname === path
        ? 'bg-[#FEF6D8] text-[#141518] font-semibold'
        : 'text-[#575B63] hover:text-[#141518] hover:bg-[#F4F1EA]'
    );

  return (
    <header className="sticky top-0 z-50 backdrop-blur-md bg-[#FAF8F3]/92 border-b border-[#EAE6DC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-3 group shrink-0">
          <div className="w-10 h-10 rounded-2xl bg-[#141518] flex items-center justify-center text-[#F5B800] shadow-sm group-hover:scale-[1.03] transition-transform">
            <UtensilsCrossed className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg tracking-tight text-[#141518]">
                Dine<span className="text-[#D49B00]">Flow</span>
              </span>
              <Badge variant="gold" className="hidden sm:inline-flex text-[10px] py-0 px-2">
                v1.0
              </Badge>
            </div>
            <p className="text-[11px] text-[#848890] font-medium leading-none mt-0.5">Scan. Order. Enjoy.</p>
          </div>
        </Link>

        {/* Desktop Role-Specific Navigation */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
          <Link to="/" className={navLinkClass('/')}>
            Platform Home
          </Link>
          {isAuthenticated ? (
            <>
              {isManagerOrAdmin && (
                <>
                  <Link to="/admin/menu" className={navLinkClass('/admin/menu')}>
                    Menu Catalog
                  </Link>
                  <Link to="/admin/promotions" className={navLinkClass('/admin/promotions')}>
                    Promotions
                  </Link>
                </>
              )}
              {canViewWaiter && (
                <Link to="/waiter/dashboard" className={navLinkClass('/waiter/dashboard')}>
                  Waiter Ops
                </Link>
              )}
              {canViewKitchen && (
                <Link to="/kitchen/kds" className={navLinkClass('/kitchen/kds')}>
                  Kitchen KDS
                </Link>
              )}
              {canViewFinance && (
                <Link to="/admin/finance" className={navLinkClass('/admin/finance')}>
                  Finance Ops
                </Link>
              )}
              {isManagerOrAdmin && (
                <Link to="/admin/reports" className={navLinkClass('/admin/reports')}>
                  Reports
                </Link>
              )}
              {role === 'SUPER_ADMIN' && (
                <Link to="/super-admin/dashboard" className={navLinkClass('/super-admin/dashboard')}>
                  Platform Control
                </Link>
              )}
            </>
          ) : (
            <>
              <Link to="/customer/entry" className={navLinkClass('/customer/entry')}>
                Guest Ordering
              </Link>
              <Link to="/staff/login" className={navLinkClass('/staff/login')}>
                Staff Login
              </Link>
              <a href="/#experiences" className="px-3 py-1.5 rounded-full text-sm font-medium text-[#575B63] hover:text-[#141518] hover:bg-[#F4F1EA]">
                5 Applications
              </a>
            </>
          )}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#EAE6DC] text-xs">
            <span
              className={cn(
                'inline-flex rounded-full h-2 w-2',
                apiOnline ? 'bg-emerald-500' : 'bg-[#F5B800]'
              )}
            />
            <span className="text-[#575B63] font-medium">
              API: {apiOnline === null ? 'Checking...' : apiOnline ? 'Healthy' : 'Preview Mode'}
            </span>
          </div>

          {isAuthenticated ? (
            <Button variant="outline" size="sm" pill onClick={() => logout()} aria-label="Sign out">
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          ) : (
            <Link to="/customer/entry" className="hidden sm:inline-flex">
              <Button variant="gold" size="sm" pill>
                Try QR Ordering
                <ChevronRight className="w-4 h-4" />
              </Button>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden w-9 h-9 rounded-full bg-white border border-[#EAE6DC] flex items-center justify-center text-[#141518] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#EAE6DC] bg-white px-4 py-3 space-y-1 shadow-lg">
          <Link to="/" className="block px-3 py-2 rounded-xl text-sm font-medium text-[#141518] hover:bg-[#FAF8F3]">
            Platform Home
          </Link>
          {isAuthenticated ? (
            <>
              {isManagerOrAdmin && (
                <>
                  <Link to="/admin/menu" className="block px-3 py-2 rounded-xl text-sm font-medium text-[#141518] hover:bg-[#FAF8F3]">Menu Catalog</Link>
                  <Link to="/admin/promotions" className="block px-3 py-2 rounded-xl text-sm font-medium text-[#141518] hover:bg-[#FAF8F3]">Promotions</Link>
                </>
              )}
              {canViewWaiter && (
                <Link to="/waiter/dashboard" className="block px-3 py-2 rounded-xl text-sm font-medium text-[#141518] hover:bg-[#FAF8F3]">Waiter Ops</Link>
              )}
              {canViewKitchen && (
                <Link to="/kitchen/kds" className="block px-3 py-2 rounded-xl text-sm font-medium text-[#141518] hover:bg-[#FAF8F3]">Kitchen KDS</Link>
              )}
              {canViewFinance && (
                <Link to="/admin/finance" className="block px-3 py-2 rounded-xl text-sm font-medium text-[#141518] hover:bg-[#FAF8F3]">Finance Ops</Link>
              )}
              {isManagerOrAdmin && (
                <Link to="/admin/reports" className="block px-3 py-2 rounded-xl text-sm font-medium text-[#141518] hover:bg-[#FAF8F3]">Reports</Link>
              )}
            </>
          ) : (
            <>
              <Link to="/customer/entry" className="block px-3 py-2 rounded-xl text-sm font-semibold text-[#141518] bg-[#FEF6D8]">Guest QR Ordering</Link>
              <Link to="/staff/login" className="block px-3 py-2 rounded-xl text-sm font-medium text-[#141518] hover:bg-[#FAF8F3]">Staff Login</Link>
              <Link to="/super-admin/login" className="block px-3 py-2 rounded-xl text-sm font-medium text-[#575B63] hover:bg-[#FAF8F3]">Super Admin Login</Link>
            </>
          )}
        </div>
      )}
    </header>
  );
};
