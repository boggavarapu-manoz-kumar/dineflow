import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Play, RefreshCw, RotateCcw } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { PERMISSIONS } from '@/lib/permissions/rbac';
import { Button } from '@/components/ui/Button';
import { DataTable, SurfaceCard } from '@/components/shared/DataSurface';
import { ErrorState, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { Modal } from '@/components/shared/Overlay';
import { SelectField, TextField } from '@/components/shared/FormControls';
import { formatMoney } from '@/features/customer/customerApi';
import { billingApi, type PaymentRecord } from './billingApi';
import { cn } from '@/design-system/cn';

export const PaymentsAndRefundsPage: React.FC = () => {
  const { user, hasAnyPermission } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();

  const isHotelAdmin = user?.role === 'HOTEL_ADMIN' || user?.role === 'HOTEL_OWNER';
  const canRequestRefund = isHotelAdmin || hasAnyPermission([PERMISSIONS.REFUND_REQUEST]);
  const canApproveRefund = isHotelAdmin || hasAnyPermission([PERMISSIONS.REFUND_APPROVE]);
  const canExecuteRefund = isHotelAdmin || hasAnyPermission([PERMISSIONS.REFUND_EXECUTE]);

  const [tab, setTab] = useState<'payments' | 'refunds'>('payments');
  const [refundTarget, setRefundTarget] = useState<PaymentRecord | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundMethod, setRefundMethod] = useState<'ORIGINAL_SOURCE' | 'CASH'>('ORIGINAL_SOURCE');
  const [refundReason, setRefundReason] = useState('');
  const [refundError, setRefundError] = useState<string | null>(null);

  const { data: payments = [], isLoading: pmtLoading, error: pmtError, refetch: refetchPayments } = useQuery({
    queryKey: ['staff-payments'],
    queryFn: billingApi.listPayments,
    retry: false,
  });

  const { data: refunds = [], isLoading: refLoading, refetch: refetchRefunds } = useQuery({
    queryKey: ['staff-refunds'],
    queryFn: billingApi.listRefunds,
    retry: false,
  });

  const requestRefundMutation = useMutation({
    mutationFn: () =>
      billingApi.requestRefund({
        paymentId: refundTarget!.id,
        amount: Number(refundAmount),
        refundMethod,
        reason: refundReason.trim(),
      }),
    onSuccess: (ref) => {
      qc.invalidateQueries({ queryKey: ['staff-refunds'] });
      qc.invalidateQueries({ queryKey: ['staff-payments'] });
      setRefundTarget(null);
      setRefundAmount('');
      setRefundReason('');
      setRefundError(null);
      notify({ title: `Refund requested (${ref.refundReference})`, tone: 'success' });
    },
    onError: (err) => setRefundError(err instanceof Error ? err.message : 'Refund request failed.'),
  });

  const approveMutation = useMutation({
    mutationFn: (refundId: string) => billingApi.approveRefund(refundId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff-refunds'] });
      notify({ title: 'Refund approved', tone: 'success' });
    },
    onError: (err) => notify({ title: 'Approval failed', description: err instanceof Error ? err.message : undefined, tone: 'error' }),
  });

  const executeMutation = useMutation({
    mutationFn: (refundId: string) => billingApi.executeRefund(refundId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff-refunds'] });
      qc.invalidateQueries({ queryKey: ['staff-payments'] });
      notify({ title: 'Refund execution triggered', tone: 'success' });
    },
    onError: (err) => notify({ title: 'Execution failed', description: err instanceof Error ? err.message : undefined, tone: 'error' }),
  });

  const maxRefundable = refundTarget
    ? Math.max(0, Number(refundTarget.paidAmount) - Number(refundTarget.refundedAmount || 0))
    : 0;

  const handleRefundSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(refundAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setRefundError('Refund amount must be greater than zero.');
      return;
    }
    if (amt > maxRefundable) {
      setRefundError(
        `Cannot exceed remaining refundable balance (${formatMoney(maxRefundable, refundTarget?.currencyCode)}).`
      );
      return;
    }
    if (!refundReason.trim()) {
      setRefundError('A mandatory refund reason is required.');
      return;
    }
    setRefundError(null);
    requestRefundMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="df-type-label text-[var(--df-accent)]">Settlements & Refunds</span>
          <h1 className="df-type-section text-[var(--df-ink-primary)] mt-1">Payments & Refunds</h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[var(--df-radius-pill)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-0.5">
            <button
              type="button"
              onClick={() => setTab('payments')}
              aria-pressed={tab === 'payments'}
              className={cn(
                'px-3.5 py-1.5 rounded-[var(--df-radius-pill)] text-xs font-semibold cursor-pointer',
                tab === 'payments' ? 'bg-[var(--df-bg-near-black)] text-white' : 'text-[var(--df-ink-secondary)]'
              )}
            >
              Payments ({payments.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('refunds')}
              aria-pressed={tab === 'refunds'}
              className={cn(
                'px-3.5 py-1.5 rounded-[var(--df-radius-pill)] text-xs font-semibold cursor-pointer',
                tab === 'refunds' ? 'bg-[var(--df-bg-near-black)] text-white' : 'text-[var(--df-ink-secondary)]'
              )}
            >
              Refunds ({refunds.length})
            </button>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetchPayments();
              refetchRefunds();
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {tab === 'payments' && (
        <SurfaceCard title="Payment Transactions" subtitle="Backend-verified cash and online payment ledger">
          {pmtLoading ? (
            <PageSkeleton rows={3} />
          ) : pmtError ? (
            <ErrorState
              title="Unable to load payments"
              message={pmtError instanceof Error ? pmtError.message : 'Network error'}
              onRetry={() => refetchPayments()}
            />
          ) : (
            <DataTable
              rows={payments}
              rowKey={(p) => p.id}
              emptyMessage="No payments recorded yet."
              columns={[
                {
                  key: 'ref',
                  header: 'Reference',
                  render: (p) => (
                    <div>
                      <p className="font-mono font-semibold">{p.paymentReference}</p>
                      <p className="text-xs text-[var(--df-ink-muted)]">
                        {p.paymentMethod} {p.paymentProvider ? `· ${p.paymentProvider}` : ''}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (p) => (
                    <StatusBadge
                      tone={
                        p.paymentStatus === 'SUCCEEDED' || p.paymentStatus === 'SUCCESS'
                          ? 'success'
                          : p.paymentStatus === 'FAILED' || p.paymentStatus === 'REVERSED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {p.paymentStatus}
                    </StatusBadge>
                  ),
                },
                { key: 'paid', header: 'Confirmed Paid', align: 'right', render: (p) => formatMoney(p.paidAmount, p.currencyCode) },
                {
                  key: 'refunded',
                  header: 'Refunded',
                  align: 'right',
                  render: (p) => formatMoney(p.refundedAmount || 0, p.currencyCode),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'right',
                  render: (p) => {
                    const remaining = Number(p.paidAmount) - Number(p.refundedAmount || 0);
                    if (
                      !canRequestRefund ||
                      (p.paymentStatus !== 'SUCCEEDED' && p.paymentStatus !== 'SUCCESS') ||
                      remaining <= 0
                    ) {
                      return <span className="text-xs text-[var(--df-ink-muted)]">—</span>;
                    }
                    return (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setRefundTarget(p);
                          setRefundAmount(String(remaining));
                          setRefundReason('');
                          setRefundError(null);
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Request Refund
                      </Button>
                    );
                  },
                },
              ]}
            />
          )}
        </SurfaceCard>
      )}

      {tab === 'refunds' && (
        <SurfaceCard title="Refund Workflow" subtitle="Audited request → approval → execution pipeline">
          {refLoading ? (
            <PageSkeleton rows={3} />
          ) : (
            <DataTable
              rows={refunds}
              rowKey={(r) => r.id}
              emptyMessage="No refund requests recorded."
              columns={[
                {
                  key: 'ref',
                  header: 'Refund #',
                  render: (r) => (
                    <div>
                      <p className="font-mono font-semibold">{r.refundReference}</p>
                      <p className="text-xs text-[var(--df-ink-muted)]">{r.refundMethod}</p>
                    </div>
                  ),
                },
                { key: 'reason', header: 'Reason', render: (r) => <span className="text-xs">{r.reason}</span> },
                {
                  key: 'status',
                  header: 'Status',
                  render: (r) => (
                    <StatusBadge
                      tone={
                        r.refundStatus === 'SUCCEEDED' || r.refundStatus === 'SETTLED'
                          ? 'success'
                          : r.refundStatus === 'FAILED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {r.refundStatus}
                    </StatusBadge>
                  ),
                },
                { key: 'amt', header: 'Amount', align: 'right', render: (r) => formatMoney(r.refundAmount, r.currencyCode) },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'right',
                  render: (r) => (
                    <div className="inline-flex items-center gap-1.5">
                      {canApproveRefund && r.refundStatus === 'REQUESTED' && (
                        <Button
                          variant="charcoal"
                          size="sm"
                          disabled={approveMutation.isPending}
                          onClick={() => approveMutation.mutate(r.id)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </Button>
                      )}
                      {canExecuteRefund && r.refundStatus === 'APPROVED' && (
                        <Button
                          variant="accent"
                          size="sm"
                          disabled={executeMutation.isPending}
                          onClick={() => executeMutation.mutate(r.id)}
                        >
                          <Play className="h-3.5 w-3.5" /> Execute
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          )}
        </SurfaceCard>
      )}

      {/* Request Refund Modal */}
      <Modal
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Request Refund — ${refundTarget?.paymentReference || ''}`}
        description={`Maximum refundable balance: ${formatMoney(maxRefundable, refundTarget?.currencyCode)}`}
      >
        <form onSubmit={handleRefundSubmit} noValidate className="space-y-4">
          <TextField
            id="refund-amount"
            label={`Refund Amount (${refundTarget?.currencyCode || 'INR'})`}
            type="number"
            step="0.01"
            min={0.01}
            max={maxRefundable}
            value={refundAmount}
            onChange={(e) => setRefundAmount(e.target.value)}
            error={refundError || undefined}
          />
          <SelectField
            label="Refund Method"
            value={refundMethod}
            onChange={(e) => setRefundMethod(e.target.value as 'ORIGINAL_SOURCE' | 'CASH')}
            options={[
              { value: 'ORIGINAL_SOURCE', label: 'Original Payment Source' },
              { value: 'CASH', label: 'Counter Cash Refund' },
            ]}
          />
          <TextField
            id="refund-reason"
            label="Mandatory Reason"
            placeholder="Duplicate charge / order adjustment"
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" size="sm" disabled={requestRefundMutation.isPending}>
              {requestRefundMutation.isPending ? 'Submitting…' : 'Submit Refund Request'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
