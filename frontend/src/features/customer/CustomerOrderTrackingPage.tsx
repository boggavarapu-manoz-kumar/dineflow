import React from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Receipt, RefreshCw, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { useToast } from '@/app/providers/ToastProvider';
import { ApiError } from '@/lib/api/client';
import { customerApi, formatMoney, type OrderStatus } from './customerApi';
import { useCustomerSession } from './CustomerSessionContext';
import { cn } from '@/design-system/cn';

const LIFECYCLE_STEPS: Array<{ status: OrderStatus; label: string }> = [
  { status: 'PLACED', label: 'Order Placed' },
  { status: 'ACCEPTED', label: 'Accepted by Staff' },
  { status: 'PREPARING', label: 'Preparing in Kitchen' },
  { status: 'READY', label: 'Ready for Pickup' },
  { status: 'SERVED', label: 'Served at Table' },
];

export const CustomerOrderTrackingPage: React.FC = () => {
  const { orderId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { notify } = useToast();
  const { hasActiveSession, clearSession } = useCustomerSession();

  const justPlaced = searchParams.get('placed') === '1';

  const { data: order, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['customer-order', orderId],
    queryFn: () => customerApi.getOrder(orderId),
    enabled: hasActiveSession && Boolean(orderId),
    refetchInterval: 15000,
    retry: false,
  });

  const { data: bill } = useQuery({
    queryKey: ['customer-bill-current'],
    queryFn: customerApi.getCurrentBill,
    enabled: hasActiveSession && Boolean(order),
    retry: false,
  });

  const cancelMutation = useMutation({
    mutationFn: () => customerApi.cancelOrder(orderId, 'Cancelled by customer'),
    onSuccess: (updated) => {
      qc.setQueryData(['customer-order', orderId], updated);
      qc.invalidateQueries({ queryKey: ['customer-orders'] });
      notify({ title: 'Order cancelled', tone: 'info' });
    },
    onError: (err) => {
      notify({
        title: 'Cannot cancel order',
        description: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    },
  });

  if (!hasActiveSession) {
    return (
      <div className="py-8">
        <EmptyState
          title="Dining session expired"
          description="Scan your table QR code to view your active orders."
          action={
            <Link to="/customer/entry?reason=expired">
              <Button variant="accent" size="md">
                Return to Table QR
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (isLoading) return <PageSkeleton rows={3} />;

  if (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      return (
        <div className="py-8">
          <EmptyState
            title="Unable to access order"
            description="Your session may have expired or this order belongs to another dining session."
            action={
              <Button
                variant="accent"
                size="md"
                onClick={() => {
                  clearSession();
                  navigate('/customer/entry?reason=expired', { replace: true });
                }}
              >
                Scan Table QR
              </Button>
            }
          />
        </div>
      );
    }
    return (
      <ErrorState
        title="Could not load order status"
        message={error instanceof Error ? error.message : 'Network error'}
        onRetry={() => refetch()}
      />
    );
  }

  if (!order) return null;

  const isCancelled = order.status === 'CANCELLED';
  const currentIdx = LIFECYCLE_STEPS.findIndex((s) => s.status === order.status);

  return (
    <div className="space-y-5 pb-12">
      {justPlaced && !isCancelled && (
        <div
          role="status"
          className="rounded-[var(--df-radius-md)] bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3 text-emerald-950"
        >
          <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold">Order confirmed — {order.orderNumber}</p>
            <p className="text-xs text-emerald-800 mt-0.5">
              Your order has been sent to the restaurant team. Follow live preparation progress below.
            </p>
          </div>
        </div>
      )}

      {/* Order Header */}
      <section className="rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="df-type-label text-[var(--df-ink-muted)]">Order Fulfilment</p>
            <h1 className="df-type-section text-[var(--df-ink-primary)] mt-1 font-mono">
              {order.orderNumber}
            </h1>
            <p className="text-xs text-[var(--df-ink-muted)] mt-1">
              Table {order.tableNumber} · Placed{' '}
              {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <StatusBadge tone={isCancelled ? 'danger' : order.status === 'SERVED' ? 'success' : 'accent'}>
              {order.status}
            </StatusBadge>
            <button
              type="button"
              onClick={() => refetch()}
              aria-label="Refresh order status"
              className="h-9 w-9 rounded-full border border-[var(--df-border-subtle)] flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
            </button>
          </div>
        </div>

        {/* Status Timeline */}
        {isCancelled ? (
          <div className="mt-5 rounded-[var(--df-radius-md)] bg-red-50 border border-red-200 p-4 flex items-center gap-3 text-xs text-red-800">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>This order was cancelled.</span>
          </div>
        ) : (
          <ol aria-label="Order preparation timeline" className="mt-6 space-y-3">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const reached = idx <= currentIdx;
              const isCurrent = idx === currentIdx;
              return (
                <li key={step.status} className="flex items-center gap-3">
                  <span
                    className={cn(
                      'h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 border',
                      reached
                        ? 'bg-[var(--df-accent)] border-[var(--df-accent)] text-white'
                        : 'bg-[var(--df-bg-ivory)] border-[var(--df-border-strong)] text-[var(--df-ink-muted)]'
                    )}
                  >
                    {reached ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                  </span>
                  <span
                    className={cn(
                      'text-sm',
                      isCurrent
                        ? 'font-semibold text-[var(--df-ink-primary)]'
                        : reached
                          ? 'text-[var(--df-ink-secondary)]'
                          : 'text-[var(--df-ink-muted)]'
                    )}
                  >
                    {step.label}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        {order.status === 'PLACED' && (
          <div className="mt-5 pt-4 border-t border-[var(--df-border-subtle)]">
            <Button
              variant="outline"
              size="sm"
              disabled={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
            >
              {cancelMutation.isPending ? 'Cancelling…' : 'Cancel Order'}
            </Button>
          </div>
        )}
      </section>

      {/* Separate Payment & Bill Status Card (NEVER conflate SERVED with PAID) */}
      <section
        aria-label="Billing and payment status"
        className="rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[var(--df-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--df-ink-primary)]">
              Bill & Payment Status
            </h2>
          </div>
          <StatusBadge tone={bill?.status === 'PAID' ? 'success' : 'warning'}>
            {bill ? bill.status : 'UNBILLED'}
          </StatusBadge>
        </div>

        {bill ? (
          <div className="mt-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-[var(--df-ink-secondary)]">
              <span>Bill Number</span>
              <span className="font-mono font-semibold text-[var(--df-ink-primary)]">{bill.billNumber}</span>
            </div>
            {bill.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="font-mono">-{formatMoney(bill.discountAmount, bill.currencyCode)}</span>
              </div>
            )}
            <div className="flex justify-between text-[var(--df-ink-secondary)]">
              <span>Paid Amount</span>
              <span className="font-mono">{formatMoney(bill.paidAmount, bill.currencyCode)}</span>
            </div>
            <div className="flex justify-between font-semibold text-[var(--df-ink-primary)] pt-1.5 border-t border-[var(--df-border-subtle)]">
              <span>Outstanding Balance</span>
              <span className="font-mono">{formatMoney(bill.outstandingBalance, bill.currencyCode)}</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--df-ink-secondary)] mt-2.5">
            Order fulfilment and payment are tracked separately. Your bill will appear here once generated by the restaurant.
          </p>
        )}
      </section>

      {/* Ordered Items Snapshot */}
      <section className="rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--df-ink-primary)]">Ordered Items</h2>
        <ul className="divide-y divide-[var(--df-border-subtle)] text-sm">
          {order.items.map((item) => (
            <li key={item.itemId} className="py-2.5 flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-[var(--df-ink-primary)]">
                  <span className="font-mono font-semibold text-[var(--df-accent)] mr-1.5">
                    {item.quantity}×
                  </span>
                  {item.itemName}
                </p>
                {item.variantName && (
                  <p className="text-xs text-[var(--df-ink-muted)]">{item.variantName}</p>
                )}
                {item.options.length > 0 && (
                  <p className="text-xs text-[var(--df-ink-muted)]">
                    {item.options.map((o) => o.optionName).join(', ')}
                  </p>
                )}
              </div>
              <span className="font-mono text-xs font-semibold shrink-0">
                {formatMoney(item.lineTotal, order.currencyCode)}
              </span>
            </li>
          ))}
        </ul>
        <div className="pt-3 border-t border-[var(--df-border-subtle)] flex justify-between text-sm font-semibold">
          <span>Order Total</span>
          <span className="font-mono">{formatMoney(order.grandTotal, order.currencyCode)}</span>
        </div>
      </section>

      <div className="flex gap-3">
        <Link to="/customer/menu" className="flex-1">
          <Button variant="outline" size="md" className="w-full">
            Order More Items
          </Button>
        </Link>
        <Link to="/customer/orders" className="flex-1">
          <Button variant="charcoal" size="md" className="w-full">
            All My Orders
          </Button>
        </Link>
      </div>
    </div>
  );
};
