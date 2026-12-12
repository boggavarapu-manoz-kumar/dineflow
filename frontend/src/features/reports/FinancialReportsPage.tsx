import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileSpreadsheet, FileText, Printer, RefreshCw } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useTenantBranch } from '@/app/providers/TenantBranchProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { PERMISSIONS } from '@/lib/permissions/rbac';
import { Button } from '@/components/ui/Button';
import { DataTable, StatTile, SurfaceCard } from '@/components/shared/DataSurface';
import { ErrorState, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { formatMoney } from '@/features/customer/customerApi';
import { reportsApi, type FullReportPeriod } from './reportsApi';
import { cn } from '@/design-system/cn';

const PERIODS: Array<{ value: FullReportPeriod; label: string }> = [
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'CUSTOM', label: 'Custom Range' },
];

export const FinancialReportsPage: React.FC = () => {
  const { user, hasAnyPermission } = useAuth();
  const { branchId, canSwitchBranch, setActiveBranchId } = useTenantBranch();
  const { notify } = useToast();

  const browserTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }, []);

  const canExport =
    hasAnyPermission([PERMISSIONS.REPORT_FINANCIAL_EXPORT]) ||
    user?.role === 'HOTEL_ADMIN' ||
    user?.role === 'HOTEL_OWNER';

  const todayIso = new Date().toISOString().slice(0, 10);
  const [period, setPeriod] = useState<FullReportPeriod>('MONTHLY');
  const [fromDate, setFromDate] = useState(todayIso);
  const [toDate, setToDate] = useState(todayIso);
  const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);

  const queryParams = useMemo(
    () => ({
      period,
      fromDate: period === 'CUSTOM' ? fromDate : undefined,
      toDate: period === 'CUSTOM' ? toDate : undefined,
      branchId,
      timezone: browserTz,
    }),
    [period, fromDate, toDate, branchId, browserTz]
  );

  const { data: report, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['financial-reports-detail', queryParams],
    queryFn: () => reportsApi.getFinancialReport(queryParams),
    placeholderData: (prev) => prev,
    retry: false,
  });

  const handleExport = async (type: 'csv' | 'pdf') => {
    setExporting(type);
    try {
      if (type === 'csv') await reportsApi.exportCsv(queryParams);
      else await reportsApi.exportPdf(queryParams);
      notify({ title: `Financial report exported (${type.toUpperCase()})`, tone: 'success' });
    } catch (err) {
      notify({
        title: 'Export failed',
        description: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    } finally {
      setExporting(null);
    }
  };

  const currency = report?.currencyCode || 'INR';
  const trendPoints = useMemo(() => {
    if (!report) return [];
    return report.dailyTrend?.length > 0 ? report.dailyTrend : report.monthlyTrend || [];
  }, [report]);
  const maxTrend = useMemo(
    () => Math.max(1, ...trendPoints.map((p) => Number(p.totalBillValue || p.grossSales || 0))),
    [trendPoints]
  );

  const totalMethodAmount = useMemo(
    () =>
      (report?.paymentMethodBreakdown ?? []).reduce(
        (sum, m) => sum + Number(m.confirmedAmount || 0),
        0
      ),
    [report]
  );

  return (
    <div className="space-y-6">
      {/* Header & Exports */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="df-type-label text-[var(--df-accent)]">Authoritative Ledger</span>
          <h1 className="df-type-section text-[var(--df-ink-primary)] mt-1">
            Financial Reports & Analytics
          </h1>
          <p className="text-xs text-[var(--df-ink-muted)] mt-1">
            Timezone: <span className="font-mono">{report?.timezone || browserTz}</span>
            {report && (
              <>
                {' '}· Window: <span className="font-mono">{report.fromDate} → {report.toDate}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canExport && (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={exporting !== null}
                onClick={() => handleExport('csv')}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                {exporting === 'csv' ? 'Exporting…' : 'Export CSV'}
              </Button>
              <Button
                variant="charcoal"
                size="sm"
                disabled={exporting !== null}
                onClick={() => handleExport('pdf')}
              >
                <FileText className="h-3.5 w-3.5" />
                {exporting === 'pdf' ? 'Exporting…' : 'Export PDF'}
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print
          </Button>
          <Button variant="ghost" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {/* Supported Backend Filter Bar */}
      <SurfaceCard>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <p className="text-xs font-semibold text-[var(--df-ink-primary)] mb-1.5">Period</p>
            <div role="group" aria-label="Report period" className="inline-flex flex-wrap gap-1.5">
              {PERIODS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPeriod(p.value)}
                  aria-pressed={period === p.value}
                  className={cn(
                    'h-9 px-3.5 rounded-[var(--df-radius-pill)] text-xs font-semibold cursor-pointer transition-colors',
                    period === p.value
                      ? 'bg-[var(--df-bg-near-black)] text-white'
                      : 'bg-[var(--df-bg-ivory)] text-[var(--df-ink-secondary)] border border-[var(--df-border-subtle)]'
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {period === 'CUSTOM' && (
            <>
              <div>
                <label htmlFor="report-from" className="block text-xs font-semibold mb-1.5">
                  From Date
                </label>
                <input
                  id="report-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="h-9 px-3 rounded-[var(--df-radius-sm)] border border-[var(--df-border-strong)] bg-[var(--df-bg-surface)] text-xs"
                />
              </div>
              <div>
                <label htmlFor="report-to" className="block text-xs font-semibold mb-1.5">
                  To Date
                </label>
                <input
                  id="report-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="h-9 px-3 rounded-[var(--df-radius-sm)] border border-[var(--df-border-strong)] bg-[var(--df-bg-surface)] text-xs"
                />
              </div>
            </>
          )}

          {canSwitchBranch && (report?.branchBreakdown?.length ?? 0) > 1 && (
            <div>
              <label htmlFor="report-branch" className="block text-xs font-semibold mb-1.5">
                Branch
              </label>
              <select
                id="report-branch"
                value={branchId || ''}
                onChange={(e) => setActiveBranchId(e.target.value || null)}
                className="h-9 px-3 rounded-[var(--df-radius-sm)] border border-[var(--df-border-strong)] bg-[var(--df-bg-surface)] text-xs"
              >
                <option value="">All Authorized Branches</option>
                {report!.branchBreakdown.map((b) => (
                  <option key={b.branchId} value={b.branchId}>
                    {b.branchName}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </SurfaceCard>

      {isLoading ? (
        <PageSkeleton rows={5} />
      ) : error ? (
        <ErrorState
          title="Unable to generate financial report"
          message={error instanceof Error ? error.message : 'Network error'}
          onRetry={() => refetch()}
        />
      ) : report ? (
        <>
          {/* 5 Strictly Distinct Authoritative Measures */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <StatTile
              label="Order Value"
              value={formatMoney(report.totalOrderValue, currency)}
              detail={`${report.totalOrderCount} orders (${report.cancelledOrderCount} cancelled)`}
            />
            <StatTile
              label="Billed Amount"
              value={formatMoney(report.totalBillValue, currency)}
              detail={`${report.billCount} bills · Avg ${formatMoney(report.averageBillValue, currency)}`}
            />
            <StatTile
              label="Confirmed Collections"
              value={formatMoney(report.confirmedCollectionTotal, currency)}
              detail={`Cash ${formatMoney(report.cashCollectionTotal, currency)} · Online ${formatMoney(report.onlineCollectionTotal, currency)}`}
            />
            <StatTile
              label="Refunds"
              value={formatMoney(report.refundTotal, currency)}
              detail={`${report.refundCount} refund(s) · Net ${formatMoney(report.netConfirmedCollection, currency)}`}
            />
            <StatTile
              label="Outstanding Balance"
              value={formatMoney(report.outstandingBalance, currency)}
              detail={`${report.outstandingBillCount} unpaid / partial bill(s)`}
            />
          </div>

          {/* Revenue Trend & Payment Method Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <SurfaceCard
              title="Revenue Trend"
              subtitle="Authoritative billed value by period bucket"
              className="lg:col-span-7"
            >
              {trendPoints.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--df-ink-muted)]">
                  No trend data recorded for this window.
                </p>
              ) : (
                <div
                  role="img"
                  aria-label={`Revenue trend across ${trendPoints.length} buckets`}
                  className="flex items-end gap-2 h-48 pt-4"
                >
                  {trendPoints.map((pt) => {
                    const val = Number(pt.totalBillValue || pt.grossSales || 0);
                    const pct = Math.max(6, Math.round((val / maxTrend) * 100));
                    return (
                      <div key={pt.bucketLabel} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                        <div
                          title={`${pt.bucketLabel}: ${formatMoney(val, currency)} (${pt.billCount} bills)`}
                          className="w-full max-w-[38px] rounded-t-[var(--df-radius-xs)] bg-[var(--df-accent)]/85 hover:bg-[var(--df-accent)]"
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
              title="Payment Method Distribution"
              subtitle="Confirmed collections by settlement rail"
              className="lg:col-span-5"
            >
              {report.paymentMethodBreakdown.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--df-ink-muted)]">
                  No confirmed settlements in this period.
                </p>
              ) : (
                <div className="space-y-4">
                  {report.paymentMethodBreakdown.map((pm) => {
                    const pct =
                      totalMethodAmount > 0
                        ? Math.round((Number(pm.confirmedAmount) / totalMethodAmount) * 100)
                        : 0;
                    return (
                      <div key={pm.paymentMethod} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[var(--df-ink-primary)]">
                            {pm.paymentMethod}{' '}
                            <span className="text-[var(--df-ink-muted)] font-normal">
                              ({pm.transactionCount} txn)
                            </span>
                          </span>
                          <span className="font-mono font-semibold">
                            {formatMoney(pm.confirmedAmount, currency)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--df-bg-cream)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--df-accent)] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SurfaceCard>
          </div>

          {/* Tax & Discount Summary */}
          <SurfaceCard title="Tax, Discount & Service Charge Summary">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
              {[
                ['Gross Sales', report.grossSales],
                ['Discounts', -report.discountTotal],
                ['Net Sales', report.netSales],
                ['Tax Collected', report.taxTotal],
                ['Service Charge', report.serviceChargeTotal],
                ['Total Billed', report.totalBillValue],
              ].map(([label, val]) => (
                <div key={String(label)} className="p-3 rounded-[var(--df-radius-sm)] bg-[var(--df-bg-ivory)]">
                  <p className="text-[var(--df-ink-muted)]">{label}</p>
                  <p className="font-mono text-sm font-semibold text-[var(--df-ink-primary)] mt-1">
                    {formatMoney(Number(val), currency)}
                  </p>
                </div>
              ))}
            </div>
          </SurfaceCard>

          {/* Branch Performance Table */}
          {report.branchBreakdown.length > 0 && (
            <SurfaceCard
              title="Branch Comparison"
              headerAction={<StatusBadge tone="neutral">{report.branchBreakdown.length} Branches</StatusBadge>}
            >
              <DataTable
                rows={report.branchBreakdown}
                rowKey={(b) => b.branchId}
                columns={[
                  { key: 'name', header: 'Branch', render: (b) => <span className="font-semibold">{b.branchName}</span> },
                  { key: 'bills', header: 'Bills', align: 'right', render: (b) => b.billCount },
                  { key: 'billed', header: 'Billed Amount', align: 'right', render: (b) => formatMoney(b.totalBillValue, currency) },
                  { key: 'collected', header: 'Confirmed Collection', align: 'right', render: (b) => formatMoney(b.confirmedCollection, currency) },
                  { key: 'refunds', header: 'Refunds', align: 'right', render: (b) => formatMoney(b.refundTotal, currency) },
                  { key: 'out', header: 'Outstanding', align: 'right', render: (b) => formatMoney(b.outstandingBalance, currency) },
                ]}
              />
            </SurfaceCard>
          )}
        </>
      ) : null}

      <div className="hidden print:block text-xs text-[var(--df-ink-muted)] pt-4 border-t">
        <Download className="inline h-3 w-3 mr-1" /> Printed from DineFlow Authoritative Financial Ledger
      </div>
    </div>
  );
};
