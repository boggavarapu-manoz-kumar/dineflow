import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Printer,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { PERMISSIONS } from '@/lib/permissions/rbac';
import { Button } from '@/components/ui/Button';
import { DataTable, SurfaceCard } from '@/components/shared/DataSurface';
import { ErrorState, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { Drawer, Modal } from '@/components/shared/Overlay';
import { TextField } from '@/components/shared/FormControls';
import { formatMoney } from '@/features/customer/customerApi';
import {
  billingApi,
  type InvoiceRecord,
  type PaymentRecord,
  type StaffBillRecord,
} from './billingApi';
import { cn } from '@/design-system/cn';

export const BillingAndInvoicesPage: React.FC = () => {
  const { hasAnyPermission } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();

  const canCollectCash = hasAnyPermission([PERMISSIONS.PAYMENT_PROCESS, PERMISSIONS.BILL_COLLECT_PAYMENT]);
  const canGenerateBill = hasAnyPermission([PERMISSIONS.BILL_CREATE, PERMISSIONS.ORDER_MANAGE]);
  const canGenerateInvoice = hasAnyPermission([PERMISSIONS.INVOICE_GENERATE, PERMISSIONS.ORDER_MANAGE]);
  const canVoidBill = hasAnyPermission([PERMISSIONS.BILL_VOID, PERMISSIONS.ORDER_MANAGE]);

  const [tab, setTab] = useState<'bills' | 'invoices'>('bills');
  const [selectedBill, setSelectedBill] = useState<StaffBillRecord | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [genBillOpen, setGenBillOpen] = useState(false);
  const [billOrderIdInput, setBillOrderIdInput] = useState('');

  // Cash / partial collection state
  const [cashAmount, setCashAmount] = useState('');
  const [cashNotes, setCashNotes] = useState('');
  const [cashError, setCashError] = useState<string | null>(null);

  // Online checkout initiation state (never trusts redirect as payment proof)
  const [initiatedPayment, setInitiatedPayment] = useState<PaymentRecord | null>(null);

  // Void bill modal
  const [voidingBill, setVoidingBill] = useState<StaffBillRecord | null>(null);
  const [voidReason, setVoidReason] = useState('');

  const { data: bills = [], isLoading: billsLoading, error: billsError, refetch: refetchBills } = useQuery({
    queryKey: ['staff-bills'],
    queryFn: billingApi.listBills,
    retry: false,
  });

  const { data: invoices = [], isLoading: invLoading, refetch: refetchInvoices } = useQuery({
    queryKey: ['staff-invoices'],
    queryFn: billingApi.listInvoices,
    enabled: tab === 'invoices',
    retry: false,
  });

  const cashMutation = useMutation({
    mutationFn: () =>
      billingApi.recordCashPayment(selectedBill!.id, Number(cashAmount), cashNotes.trim() || undefined),
    onSuccess: (pmt) => {
      qc.invalidateQueries({ queryKey: ['staff-bills'] });
      qc.invalidateQueries({ queryKey: ['staff-payments'] });
      setCashAmount('');
      setCashNotes('');
      setCashError(null);
      setSelectedBill(null);
      notify({
        title: `Cash payment recorded (${pmt.paymentReference})`,
        description: `Status: ${pmt.paymentStatus}`,
        tone: 'success',
      });
    },
    onError: (err) => setCashError(err instanceof Error ? err.message : 'Cash collection failed.'),
  });

  const onlineInitMutation = useMutation({
    mutationFn: (bill: StaffBillRecord) =>
      billingApi.initiateOnlinePayment({
        billId: bill.id,
        paymentMethod: 'ONLINE',
        returnUrl: window.location.href,
      }),
    onSuccess: (pmt) => {
      setInitiatedPayment(pmt);
      notify({
        title: 'Online payment initiated',
        description: 'Status remains pending until verified by backend provider webhook/API.',
        tone: 'info',
      });
    },
    onError: (err) => notify({ title: 'Initiation failed', description: err instanceof Error ? err.message : undefined, tone: 'error' }),
  });

  const verifyOnlineMutation = useMutation({
    mutationFn: (paymentId: string) => billingApi.getPayment(paymentId),
    onSuccess: (latest) => {
      setInitiatedPayment(latest);
      qc.invalidateQueries({ queryKey: ['staff-bills'] });
      notify({ title: `Authoritative status: ${latest.paymentStatus}`, tone: 'info' });
    },
  });

  const genBillMutation = useMutation({
    mutationFn: (orderIds: string[]) => billingApi.generateBill(orderIds),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['staff-bills'] });
      setGenBillOpen(false);
      setBillOrderIdInput('');
      openBill(created);
      notify({ title: `Bill ${created.billNumber} generated`, tone: 'success' });
    },
    onError: (err) => notify({ title: 'Bill generation failed', description: err instanceof Error ? err.message : undefined, tone: 'error' }),
  });

  const genInvoiceMutation = useMutation({
    mutationFn: (billId: string) => billingApi.generateInvoice(billId),
    onSuccess: (inv) => {
      qc.invalidateQueries({ queryKey: ['staff-invoices'] });
      setSelectedInvoice(inv);
      notify({ title: `Invoice ${inv.invoiceNumber} issued`, tone: 'success' });
    },
    onError: (err) => notify({ title: 'Invoice generation failed', description: err instanceof Error ? err.message : undefined, tone: 'error' }),
  });

  const voidMutation = useMutation({
    mutationFn: () => billingApi.voidBill(voidingBill!.id, voidReason.trim()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff-bills'] });
      setVoidingBill(null);
      setVoidReason('');
      notify({ title: 'Bill voided', tone: 'info' });
    },
  });

  const openBill = (bill: StaffBillRecord) => {
    setSelectedBill(bill);
    setCashAmount(bill.outstandingBalance > 0 ? String(bill.outstandingBalance) : '');
    setCashError(null);
    setInitiatedPayment(null);
  };

  const handleCashSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBill) return;
    const amt = Number(cashAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setCashError('Enter a valid amount greater than zero.');
      return;
    }
    if (amt > Number(selectedBill.outstandingBalance)) {
      setCashError(
        `Amount cannot exceed outstanding balance (${formatMoney(selectedBill.outstandingBalance, selectedBill.currencyCode)}).`
      );
      return;
    }
    setCashError(null);
    cashMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="df-type-label text-[var(--df-accent)]">Financial Ledger</span>
          <h1 className="df-type-section text-[var(--df-ink-primary)] mt-1">Bills & GST Invoices</h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[var(--df-radius-pill)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-0.5">
            <button
              type="button"
              onClick={() => setTab('bills')}
              aria-pressed={tab === 'bills'}
              className={cn(
                'px-3.5 py-1.5 rounded-[var(--df-radius-pill)] text-xs font-semibold cursor-pointer',
                tab === 'bills' ? 'bg-[var(--df-bg-near-black)] text-white' : 'text-[var(--df-ink-secondary)]'
              )}
            >
              Bills ({bills.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('invoices')}
              aria-pressed={tab === 'invoices'}
              className={cn(
                'px-3.5 py-1.5 rounded-[var(--df-radius-pill)] text-xs font-semibold cursor-pointer',
                tab === 'invoices' ? 'bg-[var(--df-bg-near-black)] text-white' : 'text-[var(--df-ink-secondary)]'
              )}
            >
              Invoices
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => (tab === 'bills' ? refetchBills() : refetchInvoices())}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
          {tab === 'bills' && canGenerateBill && (
            <Button variant="accent" size="sm" onClick={() => setGenBillOpen(true)}>
              Generate Bill
            </Button>
          )}
        </div>
      </div>

      {tab === 'bills' && (
        <SurfaceCard title="Branch Bills" subtitle="Frozen bill snapshots with tax, service charge, discounts, and settlement balance">
          {billsLoading ? (
            <PageSkeleton rows={3} />
          ) : billsError ? (
            <ErrorState
              title="Unable to load bills"
              message={billsError instanceof Error ? billsError.message : 'Network error'}
              onRetry={() => refetchBills()}
            />
          ) : (
            <DataTable
              rows={bills}
              rowKey={(b) => b.id}
              emptyMessage="No bills generated for this branch yet."
              columns={[
                {
                  key: 'bill',
                  header: 'Bill #',
                  render: (b) => (
                    <div>
                      <p className="font-mono font-semibold">{b.billNumber}</p>
                      <p className="text-xs text-[var(--df-ink-muted)]">Table {b.tableNumber || '—'}</p>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (b) => (
                    <StatusBadge
                      tone={
                        b.status === 'PAID'
                          ? 'success'
                          : b.status === 'VOIDED'
                            ? 'danger'
                            : b.status === 'PARTIALLY_PAID'
                              ? 'accent'
                              : 'warning'
                      }
                    >
                      {b.status}
                    </StatusBadge>
                  ),
                },
                {
                  key: 'total',
                  header: 'Grand Total',
                  align: 'right',
                  render: (b) => formatMoney(b.grandTotal, b.currencyCode),
                },
                {
                  key: 'paid',
                  header: 'Paid',
                  align: 'right',
                  render: (b) => formatMoney(b.paidAmount, b.currencyCode),
                },
                {
                  key: 'balance',
                  header: 'Outstanding',
                  align: 'right',
                  render: (b) => (
                    <span className={b.outstandingBalance > 0 ? 'font-bold text-[var(--df-accent)]' : 'text-emerald-700'}>
                      {formatMoney(b.outstandingBalance, b.currencyCode)}
                    </span>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'right',
                  render: (b) => (
                    <div className="inline-flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => openBill(b)}>
                        Inspect / Settle
                      </Button>
                      {canVoidBill && b.status !== 'PAID' && b.status !== 'VOIDED' && (
                        <Button variant="ghost" size="sm" onClick={() => setVoidingBill(b)}>
                          Void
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

      {tab === 'invoices' && (
        <SurfaceCard title="Issued GST Invoices" subtitle="Immutable historical tax invoice snapshots">
          {invLoading ? (
            <PageSkeleton rows={3} />
          ) : (
            <DataTable
              rows={invoices}
              rowKey={(i) => i.id}
              emptyMessage="No invoices issued yet."
              columns={[
                { key: 'num', header: 'Invoice #', render: (i) => <span className="font-mono font-semibold">{i.invoiceNumber}</span> },
                { key: 'cust', header: 'Customer', render: (i) => i.customerName || 'Guest' },
                {
                  key: 'status',
                  header: 'Status',
                  render: (i) => <StatusBadge tone={i.status === 'ISSUED' ? 'success' : 'danger'}>{i.status}</StatusBadge>,
                },
                { key: 'total', header: 'Grand Total', align: 'right', render: (i) => formatMoney(i.grandTotal, i.currencyCode) },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'right',
                  render: (i) => (
                    <div className="inline-flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => setSelectedInvoice(i)}>
                        <FileText className="h-3.5 w-3.5" /> Preview
                      </Button>
                      <Button
                        variant="charcoal"
                        size="sm"
                        onClick={() =>
                          billingApi
                            .downloadInvoicePdf(i.id, i.invoiceNumber)
                            .catch((err) => notify({ title: 'PDF download failed', description: err.message, tone: 'error' }))
                        }
                      >
                        <Download className="h-3.5 w-3.5" /> PDF
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          )}
        </SurfaceCard>
      )}

      {/* Bill Detail, Cash/Partial Payment & Online Checkout Drawer */}
      <Drawer
        open={Boolean(selectedBill)}
        onClose={() => setSelectedBill(null)}
        title={selectedBill ? `Bill ${selectedBill.billNumber}` : 'Bill Details'}
        description={selectedBill ? `Table ${selectedBill.tableNumber || '—'} · ${selectedBill.status}` : undefined}
        className="max-w-lg"
      >
        {selectedBill && (
          <div className="space-y-6">
            {/* Frozen Bill Summary */}
            <div className="rounded-[var(--df-radius-md)] bg-[var(--df-bg-ivory)] border border-[var(--df-border-subtle)] p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--df-ink-secondary)]">Subtotal</span>
                <span className="font-mono">{formatMoney(selectedBill.subtotal, selectedBill.currencyCode)}</span>
              </div>
              {selectedBill.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono">-{formatMoney(selectedBill.discountAmount, selectedBill.currencyCode)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[var(--df-ink-secondary)]">Tax ({selectedBill.taxPercentage}%)</span>
                <span className="font-mono">{formatMoney(selectedBill.taxAmount, selectedBill.currencyCode)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--df-ink-secondary)]">
                  Service Charge ({selectedBill.serviceChargePercentage}%)
                </span>
                <span className="font-mono">{formatMoney(selectedBill.serviceChargeAmount, selectedBill.currencyCode)}</span>
              </div>
              <div className="pt-2 border-t border-[var(--df-border-subtle)] flex justify-between text-sm font-semibold">
                <span>Grand Total</span>
                <span className="font-mono">{formatMoney(selectedBill.grandTotal, selectedBill.currencyCode)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Paid So Far</span>
                <span className="font-mono">{formatMoney(selectedBill.paidAmount, selectedBill.currencyCode)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-[var(--df-accent)]">
                <span>Outstanding Balance</span>
                <span className="font-mono">{formatMoney(selectedBill.outstandingBalance, selectedBill.currencyCode)}</span>
              </div>
            </div>

            {/* Cash & Partial Counter Payment */}
            {canCollectCash && selectedBill.outstandingBalance > 0 && selectedBill.status !== 'VOIDED' && (
              <form onSubmit={handleCashSubmit} noValidate className="space-y-3 pt-4 border-t border-[var(--df-border-subtle)]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--df-ink-muted)] inline-flex items-center gap-1.5">
                  <Wallet className="h-3.5 w-3.5" /> Record Cash / Partial Payment
                </p>
                <TextField
                  id="cash-amount"
                  label={`Amount Received (${selectedBill.currencyCode})`}
                  type="number"
                  step="0.01"
                  min={0.01}
                  max={selectedBill.outstandingBalance}
                  value={cashAmount}
                  onChange={(e) => setCashAmount(e.target.value)}
                  error={cashError || undefined}
                />
                <TextField
                  id="cash-notes"
                  label="Counter Notes (Optional)"
                  placeholder="Paid at reception desk"
                  value={cashNotes}
                  onChange={(e) => setCashNotes(e.target.value)}
                />
                <Button type="submit" variant="accent" size="md" disabled={cashMutation.isPending} className="w-full">
                  {cashMutation.isPending ? 'Recording…' : 'Confirm Cash Collection'}
                </Button>
              </form>
            )}

            {/* Online Checkout Initiation (Backend-Verified Only) */}
            {canCollectCash && selectedBill.outstandingBalance > 0 && selectedBill.status !== 'VOIDED' && (
              <div className="pt-4 border-t border-[var(--df-border-subtle)] space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--df-ink-muted)] inline-flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5" /> Online Provider Checkout
                </p>
                {initiatedPayment ? (
                  <div className="rounded-[var(--df-radius-md)] bg-[var(--df-bg-cream)] border border-[var(--df-border-strong)] p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold">{initiatedPayment.paymentReference}</span>
                      <StatusBadge
                        tone={
                          initiatedPayment.paymentStatus === 'SUCCEEDED' ||
                          initiatedPayment.paymentStatus === 'SUCCESS'
                            ? 'success'
                            : 'warning'
                        }
                      >
                        {initiatedPayment.paymentStatus}
                      </StatusBadge>
                    </div>
                    <p className="text-[var(--df-ink-secondary)]">
                      Payment status is verified strictly via backend provider records — never from browser redirects.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {initiatedPayment.clientRedirectUrl && (
                        <a
                          href={initiatedPayment.clientRedirectUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--df-bg-near-black)] text-white text-xs font-semibold"
                        >
                          Open Checkout <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={verifyOnlineMutation.isPending}
                        onClick={() => verifyOnlineMutation.mutate(initiatedPayment.id)}
                      >
                        Verify Backend Status
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="md"
                    className="w-full"
                    disabled={onlineInitMutation.isPending}
                    onClick={() => onlineInitMutation.mutate(selectedBill)}
                  >
                    {onlineInitMutation.isPending ? 'Initiating…' : 'Initiate Online Payment'}
                  </Button>
                )}
              </div>
            )}

            {/* Generate Invoice */}
            {canGenerateInvoice && selectedBill.status !== 'VOIDED' && (
              <div className="pt-4 border-t border-[var(--df-border-subtle)]">
                <Button
                  variant="charcoal"
                  size="md"
                  className="w-full"
                  disabled={genInvoiceMutation.isPending}
                  onClick={() => genInvoiceMutation.mutate(selectedBill.id)}
                >
                  <FileText className="h-4 w-4" />
                  {genInvoiceMutation.isPending ? 'Issuing Invoice…' : 'Issue GST Invoice'}
                </Button>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Immutable Invoice Preview Drawer */}
      <Drawer
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={selectedInvoice ? `Invoice ${selectedInvoice.invoiceNumber}` : 'Invoice Preview'}
        description="Read-only historical tax invoice snapshot"
      >
        {selectedInvoice && (
          <div className="space-y-5">
            <div className="rounded-[var(--df-radius-md)] bg-[var(--df-bg-ivory)] border border-[var(--df-border-subtle)] p-5 space-y-3 text-xs">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold text-[var(--df-ink-primary)]">
                    {selectedInvoice.restaurantName || 'Restaurant'}
                  </p>
                  {selectedInvoice.taxRegistrationNumber && (
                    <p className="font-mono text-[11px] text-[var(--df-ink-muted)]">
                      GSTIN: {selectedInvoice.taxRegistrationNumber}
                    </p>
                  )}
                </div>
                <StatusBadge tone={selectedInvoice.status === 'ISSUED' ? 'success' : 'danger'}>
                  {selectedInvoice.status}
                </StatusBadge>
              </div>
              <div className="pt-3 border-t border-[var(--df-border-subtle)] space-y-1.5">
                <div className="flex justify-between">
                  <span>Taxable Amount</span>
                  <span className="font-mono">{formatMoney(selectedInvoice.taxableAmount, selectedInvoice.currencyCode)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax ({selectedInvoice.taxPercentage}%)</span>
                  <span className="font-mono">{formatMoney(selectedInvoice.taxAmount, selectedInvoice.currencyCode)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Service Charge</span>
                  <span className="font-mono">{formatMoney(selectedInvoice.serviceChargeAmount, selectedInvoice.currencyCode)}</span>
                </div>
                <div className="pt-2 border-t border-[var(--df-border-subtle)] flex justify-between text-sm font-bold">
                  <span>Grand Total</span>
                  <span className="font-mono">{formatMoney(selectedInvoice.grandTotal, selectedInvoice.currencyCode)}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5">
              <Button
                variant="accent"
                size="md"
                className="flex-1"
                onClick={() =>
                  billingApi
                    .downloadInvoicePdf(selectedInvoice.id, selectedInvoice.invoiceNumber)
                    .catch((err) => notify({ title: 'PDF download failed', description: err.message, tone: 'error' }))
                }
              >
                <Download className="h-4 w-4" /> Download PDF
              </Button>
              <Button variant="outline" size="md" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      {/* Generate Bill Modal */}
      <Modal
        open={genBillOpen}
        onClose={() => setGenBillOpen(false)}
        title="Generate Bill from Order(s)"
        description="Enter one or more comma-separated Order UUIDs to freeze a branch bill."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const ids = billOrderIdInput
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            if (ids.length === 0) return;
            genBillMutation.mutate(ids);
          }}
          className="space-y-4"
        >
          <TextField
            label="Order UUID(s)"
            placeholder="00000000-0000-0000-0000-000000000000"
            value={billOrderIdInput}
            onChange={(e) => setBillOrderIdInput(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setGenBillOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" size="sm" disabled={!billOrderIdInput.trim() || genBillMutation.isPending}>
              {genBillMutation.isPending ? 'Generating…' : 'Generate Bill'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Void Bill Modal */}
      <Modal
        open={Boolean(voidingBill)}
        onClose={() => setVoidingBill(null)}
        title={`Void Bill ${voidingBill?.billNumber || ''}`}
        description="Voiding a bill is audited and irreversible."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!voidReason.trim()) return;
            voidMutation.mutate();
          }}
          className="space-y-4"
        >
          <TextField label="Mandatory Void Reason" value={voidReason} onChange={(e) => setVoidReason(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setVoidingBill(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" size="sm" disabled={!voidReason.trim() || voidMutation.isPending}>
              Confirm Void
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
