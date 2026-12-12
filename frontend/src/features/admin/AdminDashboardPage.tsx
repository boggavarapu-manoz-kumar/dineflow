import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, RefreshCw } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useTenantBranch } from '@/app/providers/TenantBranchProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { PERMISSIONS } from '@/lib/permissions/rbac';
import { ApiError } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { DataTable, StatTile, SurfaceCard } from '@/components/shared/DataSurface';
import { EmptyState, ErrorState, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { formatMoney } from '@/features/customer/customerApi';
import { adminApi, type BranchSalesSummary, type ReportPeriodType } from './adminApi';
import { cn } from '@/design-system/cn';

const PERIODS: Array<{ value: ReportPeriodType; label: string }> = [
  { value: 'DAILY', label: 'Today' },
  { value: 'WEEKLY', label: '7 Days' },
  { value: 'MONTHLY', label: '30 Days' },
];

export const AdminDashboardPage: React.FC = () => {
  const { user, hasAnyPermission } = useAuth();
  const { branchId, canSwitchBranch, setActiveBranchId } = useTenantBranch();
  const { notify } = useToast();

  const [period, setPeriod] = useState<ReportPeriodType>('DAILY');

  const canViewReports =
    hasAnyPermission([PERMISSIONS.REPORT_FINANCIAL_VIEW]) ||
    user?.role === 'HOTEL_ADMIN' ||
    user?.role === 'HOTEL_OWNER';

  const canViewOrders = hasAnyPermission([PERMISSIONS.ORDER_VIEW, PERMISSIONS.WAITER_VIEW]);

  const {
    data: report,
    isLoading: reportLoading,
    error: reportError,
    refetch: refetchReport,
    isFetching: reportFetching,
  } = useQuery({
    queryKey: ['admin-financial-report', period, branchId],
    queryFn: () => adminApi.getFinancialReport(period, branchId),
    enabled: canViewReports,
    placeholderData: (prev) => prev,
    retry: false,
  });

  const {
    data: orders = [],
    refetch: refetchOrders,
  } = useQuery({
    queryKey: ['admin-live-orders', branchId],
    queryFn: adminApi.getActiveOrders,
    enabled: canViewOrders,
    retry: false,
  });

  const handleRefresh = async () => {
    await Promise.all([
      canViewReports ? refetchReport() : Promise.resolve(),
      canViewOrders ? refetchOrders() : Promise.resolve(),
    ]);
    notify({ title: 'Dashboard refreshed', tone: 'success' });
  };

  const orderStats = useMemo(() => {
    const counts: Record<string, number> = {
      PLACED: 0,
      ACCEPTED: 0,
      PREPARING: 0,
      READY: 0,
      SERVED: 0,
      CANCELLED: 0,
    };
    const activeTables = new Set<string>();
    for (const o of orders) {
      counts[o.status] = (counts[o.status] || 0) + 1;
      if (o.status !== 'SERVED' && o.status !== 'CANCELLED' && o.tableNumber) {
        activeTables.add(o.tableNumber);
      }
    }
    const pending = counts.PLACED + counts.ACCEPTED + counts.PREPARING + counts.READY;
    return { counts, pending, completed: counts.SERVED, activeTableCount: activeTables.size };
  }, [orders]);

  const trendPoints = useMemo(() => {
    if (!report) return [];
    return report.dailyTrend?.length > 0 ? report.dailyTrend : report.monthlyTrend || [];
  }, [report]);

  const maxTrendValue = useMemo(
    () => Math.max(1, ...trendPoints.map((p) => Number(p.grossSales || 0))),
    [trendPoints]
  );

  const authorizedBranches: BranchSalesSummary[] = report?.branchBreakdown ?? [];
  const currency = report?.currencyCode || 'INR';

  if (!canViewReports && !canViewOrders) {
    return (
      <EmptyState
        title="Limited Dashboard Permissions"
        description="Your role does not include financial reporting or order overview permissions. Use the sidebar to open your assigned workspace."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="df-type-label text-[var(--df-accent)]">Operations Overview</span>
          <h1 className="df-type-section text-[var(--df-ink-primary)] mt-1">
            Restaurant Performance
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Authorized Branch Selector (only when backend returns multiple authorized branches) */}
          {canSwitchBranch && authorizedBranches.length > 1 && (
            <label className="inline-flex items-center gap-2 h-9 px-3 rounded-[var(--df-radius-pill)] bg-[var(--df-bg-surface)] border border-[var(--df-border-strong)] text-xs">
              <Building2 className="h-3.5 w-3.5 text-[var(--df-accent)]" />
              <span className="sr-only">Filter by authorized branch</span>
              <select
                aria-label="Filter by authorized branch"
                value={branchId || ''}
                onChange={(e) => setActiveBranchId(e.target.value || null)}
                className="bg-transparent text-[var(--df-ink-primary)] font-medium focus:outline-none cursor-pointer"
              >
                <option value="">All Branches ({authorizedBranches.length})</option>
                {authorizedBranches.map((b) => (
                  <option key={b.branchId} value={b.branchId}>
                    {b.branchName}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Period Tabs */}
          {canViewReports && (
            <div
              role="group"
              aria-label="Reporting period"
              className="inline-flex rounded-[var(--df-radius-pill)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-0.5"
            >
              {PERIODS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPeriod(p.value)}
                  aria-pressed={period === p.value}
                  className={cn(
                    'px-3 py-1.5 rounded-[var(--df-radius-pill)] text-xs font-semibold transition-colors cursor-pointer',
                    period === p.value
                      ? 'bg-[var(--df-bg-near-black)] text-white'
                      : 'text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)]'
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}

          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={reportFetching}>
            <RefreshCw className={cn('h-3.5 w-3.5', reportFetching && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Report Error / Loading */}
      {reportLoading ? (
        <PageSkeleton rows={4} />
      ) : reportError ? (
        <ErrorState
          title={
            reportError instanceof ApiError && reportError.status === 403
              ? 'Reporting permission required'
              : 'Unable to load financial summary'
          }
          message={reportError instanceof Error ? reportError.message : 'Network error'}
          onRetry={() => refetchReport()}
        />
      ) : report ? (
        <>
          {/* Core Real Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatTile
              label="Total Sales"
              value={formatMoney(report.grossSales, currency)}
              detail={`Net ${formatMoney(report.netSales, currency)} · Tax ${formatMoney(report.taxTotal, currency)}`}
            />
            <StatTile
              label="Orders"
              value={String(report.totalOrderCount)}
              detail={
                canViewOrders
                  ? `${orderStats.pending} active · ${orderStats.completed} served · ${report.cancelledOrderCount} cancelled`
                  : `${report.cancelledOrderCount} cancelled`
              }
            />
            <StatTile
              label="Average Bill Value"
              value={formatMoney(report.averageBillValue, currency)}
              detail={`Across ${report.billCount} billed order${report.billCount === 1 ? '' : 's'}`}
            />
            <StatTile
              label="Net Collected"
              value={formatMoney(report.netConfirmedCollection, currency)}
              detail={`Outstanding ${formatMoney(report.outstandingBalance, currency)}`}
            />
          </div>

          {/* Sales Trend & Collection Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <SurfaceCard
              title="Sales Trend"
              subtitle={`${report.fromDate} to ${report.toDate} (${report.periodType})`}
              className="lg:col-span-7"
            >
              {trendPoints.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--df-ink-muted)]">
                  No sales activity recorded in this period yet.
                </p>
              ) : (
                <div
                  role="img"
                  aria-label={`Sales trend chart across ${trendPoints.length} intervals`}
                  className="flex items-end gap-2 h-44 pt-4"
                >
                  {trendPoints.map((pt) => {
                    const pct = Math.max(6, Math.round((Number(pt.grossSales || 0) / maxTrendValue) * 100));
                    return (
                      <div key={pt.bucketLabel} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                        <div
                          title={`${pt.bucketLabel}: ${formatMoney(pt.grossSales, currency)} (${pt.billCount} bills)`}
                          className="w-full max-w-[36px] rounded-t-[var(--df-radius-xs)] bg-[var(--df-accent)]/85 hover:bg-[var(--df-accent)] transition-colors"
                          style={{ height: `${pct}%` }}
                        />
                        <span className="font-mono text-[10px] text-[var(--df-ink-muted)] truncate w-full text-center">
                          {pt.bucketLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </SurfaceCard>

            <SurfaceCard
              title="Collection & Order Status"
              subtitle={canViewOrders ? `${orderStats.activeTableCount} active table(s) right now` : 'Confirmed settlement mix'}
              className="lg:col-span-5"
            >
              <div className="space-y-4">
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--df-ink-secondary)]">Cash Collection</span>
                    <span className="font-mono font-semibold">{formatMoney(report.cashCollectionTotal, currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--df-ink-secondary)]">Online Collection</span>
                    <span className="font-mono font-semibold">{formatMoney(report.onlineCollectionTotal, currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--df-ink-secondary)]">Refunds ({report.refundCount})</span>
                    <span className="font-mono font-semibold text-red-700">
                      -{formatMoney(report.refundTotal, currency)}
                    </span>
                  </div>
                </div>

                {canViewOrders && (
                  <div className="pt-4 border-t border-[var(--df-border-subtle)]">
                    <p className="df-type-label text-[var(--df-ink-muted)] mb-2.5">Live Order Status</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED'] as const).map((st) => (
                        <StatusBadge key={st} tone={st === 'READY' ? 'accent' : 'neutral'}>
                          {st}: {orderStats.counts[st] || 0}
                        </StatusBadge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </SurfaceCard>
          </div>

          {/* Branch Performance Table */}
          {authorizedBranches.length > 0 && (
            <SurfaceCard title="Branch Performance" subtitle="Authoritative sales and collections by branch">
              <DataTable
                rows={authorizedBranches}
                rowKey={(b) => b.branchId}
                columns={[
                  { key: 'branch', header: 'Branch', render: (b) => <span className="font-semibold">{b.branchName}</span> },
                  { key: 'bills', header: 'Bills', align: 'right', render: (b) => b.billCount },
                  { key: 'gross', header: 'Gross Sales', align: 'right', render: (b) => formatMoney(b.grossSales, currency) },
                  {
                    key: 'collected',
                    header: 'Net Collected',
                    align: 'right',
                    render: (b) => formatMoney(b.netConfirmedCollection, currency),
                  },
                  {
                    key: 'outstanding',
                    header: 'Outstanding',
                    align: 'right',
                    render: (b) => formatMoney(b.outstandingBalance, currency),
                  },
                ]}
              />
            </SurfaceCard>
          )}
        </>
      ) : null}

      {/* Recent Orders Feed */}
      {canViewOrders && (
        <SurfaceCard title="Recent Table Orders" subtitle="Live orders in the current branch queue">
          <DataTable
            rows={orders.slice(0, 8)}
            rowKey={(o) => o.orderId}
            emptyMessage="No recent table orders in this branch yet."
            columns={[
              { key: 'num', header: 'Order #', render: (o) => <span className="font-mono font-semibold">{o.orderNumber}</span> },
              { key: 'table', header: 'Table', render: (o) => `Table ${o.tableNumber}` },
              { key: 'items', header: 'Items', render: (o) => `${o.totalItemCount || o.items.length} item(s)` },
              {
                key: 'status',
                header: 'Status',
                render: (o) => (
                  <StatusBadge tone={o.status === 'SERVED' ? 'success' : o.status === 'CANCELLED' ? 'danger' : 'accent'}>
                    {o.status}
                  </StatusBadge>
                ),
              },
              {
                key: 'total',
                header: 'Total',
                align: 'right',
                render: (o) => formatMoney(o.grandTotal, o.currencyCode || currency),
              },
            ]}
          />
        </SurfaceCard>
      )}
    </div>
  );
};
