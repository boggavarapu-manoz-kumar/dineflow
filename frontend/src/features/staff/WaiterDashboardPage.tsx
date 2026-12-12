import React, { useCallback, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, CheckCircle2, Clock, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useTenantBranch } from '@/app/providers/TenantBranchProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { useRealtimeTopic } from '@/lib/realtime/useRealtimeTopic';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { formatMoney, type CustomerOrderResponse, type OrderStatus } from '@/features/customer/customerApi';
import { waiterApi } from './waiterApi';
import { cn } from '@/design-system/cn';

type FloorFilter = 'ALL' | 'READY' | 'NEW' | 'KITCHEN' | 'MINE';

const STATUS_PRIORITY: Record<string, number> = {
  READY: 0,
  PLACED: 1,
  PREPARING: 2,
  ACCEPTED: 3,
  SERVED: 4,
};

export const WaiterDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { tenantId, branchId } = useTenantBranch();
  const { notify } = useToast();
  const qc = useQueryClient();

  const [filter, setFilter] = useState<FloorFilter>('ALL');
  const [inflightIds, setInflightIds] = useState<Set<string>>(new Set());
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: orders = [], isLoading, error, refetch, isFetching, dataUpdatedAt } = useQuery({
    queryKey: ['waiter-floor-orders'],
    queryFn: waiterApi.getMergedWaiterFloorOrders,
    refetchInterval: 15000,
    retry: false,
  });

  const activeBranchId = branchId || orders[0]?.branchId || null;
  const topics = useMemo(() => {
    if (!tenantId || !activeBranchId) return [];
    return [`/topic/tenant/${tenantId}/branch/${activeBranchId}/waiter`];
  }, [tenantId, activeBranchId]);

  const handleRealtimeSync = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['waiter-floor-orders'] });
  }, [qc]);

  const wsState = useRealtimeTopic(
    topics,
    topics.length > 0,
    'staff',
    handleRealtimeSync,
    handleRealtimeSync
  );

  const transitionMutation = useMutation({
    mutationFn: ({ orderId, targetStatus }: { orderId: string; targetStatus: OrderStatus }) =>
      waiterApi.transitionOrder(orderId, targetStatus),
    onMutate: ({ orderId }) => {
      setActionError(null);
      setInflightIds((prev) => new Set(prev).add(orderId));
    },
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['waiter-floor-orders'] });
      notify({ title: `Order ${updated.orderNumber} → ${updated.status}`, tone: 'success' });
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Backend rejected status update.';
      setActionError(msg);
      notify({
        title: 'Status update failed',
        description: msg,
        tone: 'error',
      });
    },
    onSettled: (_, __, { orderId }) => {
      setInflightIds((prev) => {
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
    },
  });

  const counts = useMemo(
    () => ({
      all: orders.filter((o) => o.status !== 'CANCELLED').length,
      ready: orders.filter((o) => o.status === 'READY').length,
      placed: orders.filter((o) => o.status === 'PLACED').length,
      kitchen: orders.filter((o) => o.status === 'ACCEPTED' || o.status === 'PREPARING').length,
      mine: orders.filter((o) => o.status !== 'CANCELLED' && o.assignedWaiterId && o.assignedWaiterId === user?.id).length,
    }),
    [orders, user?.id]
  );

  // Operational prioritization: READY (immediate pickup) -> PLACED (new) -> Kitchen -> SERVED, oldest first
  const filtered = useMemo(() => {
    const list = orders.filter((o) => {
      if (filter === 'READY') return o.status === 'READY';
      if (filter === 'NEW') return o.status === 'PLACED';
      if (filter === 'KITCHEN') return o.status === 'ACCEPTED' || o.status === 'PREPARING';
      if (filter === 'MINE') return o.status !== 'CANCELLED' && o.assignedWaiterId === user?.id;
      return o.status !== 'CANCELLED';
    });
    return [...list].sort((a: CustomerOrderResponse, b: CustomerOrderResponse) => {
      const pa = STATUS_PRIORITY[a.status] ?? 9;
      const pb = STATUS_PRIORITY[b.status] ?? 9;
      if (pa !== pb) return pa - pb;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
  }, [orders, filter, user?.id]);

  const lastSyncedLabel = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : null;

  return (
    <div className="space-y-5">
      {/* Top Status & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="df-type-section text-[var(--df-ink-primary)]">Active Floor Queue</h1>
          <p className="text-xs text-[var(--df-ink-muted)] mt-0.5">
            {counts.ready} ready for pickup · {counts.placed} new table order(s)
            {lastSyncedLabel ? ` · Synced ${lastSyncedLabel}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <StatusBadge tone={wsState === 'CONNECTED' ? 'success' : 'warning'} dot>
            {wsState === 'CONNECTED' ? (
              <span className="inline-flex items-center gap-1">
                <Wifi className="h-3 w-3" /> Live
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <WifiOff className="h-3 w-3" /> {wsState === 'RECONNECTING' ? 'Reconnecting' : 'Auto-Sync'}
              </span>
            )}
          </StatusBadge>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} /> Refresh
          </Button>
        </div>
      </div>

      {/* Touch-Friendly Priority Filter Tabs (min 44px touch targets) */}
      <div role="tablist" aria-label="Filter waiter orders" className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            ['ALL', `All (${counts.all})`],
            ['READY', `Ready to Serve (${counts.ready})`],
            ['NEW', `New (${counts.placed})`],
            ['KITCHEN', `In Kitchen (${counts.kitchen})`],
            ['MINE', `My Tables (${counts.mine})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={filter === id}
            onClick={() => setFilter(id)}
            className={cn(
              'min-h-[44px] px-4 rounded-[var(--df-radius-pill)] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer',
              filter === id
                ? 'bg-[var(--df-bg-near-black)] text-white'
                : 'bg-[var(--df-bg-surface)] text-[var(--df-ink-secondary)] border border-[var(--df-border-subtle)]'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {actionError && (
        <ErrorState
          title="Order action rejected"
          message={actionError}
          onRetry={() => {
            setActionError(null);
            refetch();
          }}
        />
      )}

      {isLoading ? (
        <PageSkeleton rows={3} />
      ) : error && orders.length === 0 ? (
        <ErrorState
          title="Unable to load waiter queue"
          message={error instanceof Error ? error.message : 'Network error'}
          onRetry={() => refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BellRing className="h-5 w-5 text-[var(--df-accent)]" />}
          title="All tables caught up"
          description="Incoming table orders and kitchen pickup alerts will appear here automatically."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((order) => {
            const isMine = order.assignedWaiterId && order.assignedWaiterId === user?.id;
            const isBusy = inflightIds.has(order.orderId);

            return (
              <article
                key={order.orderId}
                className={cn(
                  'rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border p-5 flex flex-col justify-between gap-4 shadow-[var(--df-shadow-xs)]',
                  order.status === 'READY'
                    ? 'border-[var(--df-accent)] ring-1 ring-[var(--df-accent)]/25'
                    : 'border-[var(--df-border-subtle)]'
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center px-2.5 py-1 rounded-[var(--df-radius-pill)] bg-[var(--df-bg-near-black)] text-white text-xs font-semibold">
                        Table {order.tableNumber}
                      </span>
                      <h2 className="font-mono text-sm font-semibold text-[var(--df-ink-primary)] mt-2">
                        {order.orderNumber}
                      </h2>
                    </div>
                    <StatusBadge
                      tone={
                        order.status === 'READY'
                          ? 'accent'
                          : order.status === 'SERVED'
                            ? 'success'
                            : 'warning'
                      }
                    >
                      {order.status}
                    </StatusBadge>
                  </div>

                  <div className="mt-1.5 flex items-center gap-2 text-xs text-[var(--df-ink-muted)]">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <span>·</span>
                    <span className="font-mono font-semibold text-[var(--df-ink-primary)]">
                      {formatMoney(order.grandTotal, order.currencyCode)}
                    </span>
                    {isMine && <StatusBadge tone="neutral">Assigned</StatusBadge>}
                  </div>

                  <ul className="mt-4 pt-3 border-t border-[var(--df-border-subtle)] space-y-2 text-sm">
                    {order.items.map((item) => (
                      <li key={item.itemId} className="text-[var(--df-ink-primary)]">
                        <span className="font-mono font-semibold text-[var(--df-accent)] mr-1.5">
                          {item.quantity}×
                        </span>
                        <span className="font-medium">{item.itemName}</span>
                        {item.variantName && (
                          <span className="text-xs text-[var(--df-ink-muted)]"> ({item.variantName})</span>
                        )}
                      </li>
                    ))}
                  </ul>

                  {order.specialNotes && (
                    <p className="mt-3 p-2.5 rounded-[var(--df-radius-sm)] bg-[var(--df-accent-soft)] text-xs text-[var(--df-ink-primary)]">
                      Note: {order.specialNotes}
                    </p>
                  )}
                </div>

                {/* Large Touch-Friendly Primary Action — backend-authoritative, per-order inflight lock */}
                <div className="pt-3 border-t border-[var(--df-border-subtle)]">
                  {order.status === 'PLACED' && (
                    <Button
                      variant="accent"
                      size="lg"
                      className="w-full"
                      disabled={isBusy}
                      onClick={() => {
                        if (!isBusy) transitionMutation.mutate({ orderId: order.orderId, targetStatus: 'ACCEPTED' });
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4" /> {isBusy ? 'Updating…' : 'Accept & Send to Kitchen'}
                    </Button>
                  )}
                  {order.status === 'READY' && (
                    <Button
                      variant="charcoal"
                      size="lg"
                      className="w-full"
                      disabled={isBusy}
                      onClick={() => {
                        if (!isBusy) transitionMutation.mutate({ orderId: order.orderId, targetStatus: 'SERVED' });
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4" /> {isBusy ? 'Updating…' : 'Mark Served to Table'}
                    </Button>
                  )}
                  {(order.status === 'ACCEPTED' || order.status === 'PREPARING') && (
                    <p className="text-center text-xs font-medium text-[var(--df-ink-muted)] py-2.5 rounded-[var(--df-radius-pill)] bg-[var(--df-bg-ivory)]">
                      Preparing in kitchen…
                    </p>
                  )}
                  {order.status === 'SERVED' && (
                    <p className="text-center text-xs font-semibold text-emerald-700 py-2.5 rounded-[var(--df-radius-pill)] bg-emerald-50">
                      Delivered to Table {order.tableNumber}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
