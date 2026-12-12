import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ChefHat, Flame, RefreshCw, Timer, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useTenantBranch } from '@/app/providers/TenantBranchProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { PERMISSIONS } from '@/lib/permissions/rbac';
import { useRealtimeTopic } from '@/lib/realtime/useRealtimeTopic';
import { ErrorState, PageSkeleton } from '@/components/shared/FeedbackStates';
import { kitchenApi, type KitchenOrderTicket } from './kitchenApi';
import { cn } from '@/design-system/cn';

function elapsedMinutes(iso: string, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000));
}

function formatElapsed(iso: string, nowMs: number): string {
  const totalSecs = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${mins}m ${secs.toString().padStart(2, '0')}s`;
}

/**
 * Isolated self-ticking preparation timer badge.
 * Updates only this leaf node every 5s so large KDS order queues never trigger
 * expensive full-page re-renders on every timer tick.
 */
const ElapsedTimerBadge: React.FC<{ iso: string }> = React.memo(({ iso }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  const mins = elapsedMinutes(iso, nowMs);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-mono text-xs font-bold px-2 py-1 rounded',
        mins >= 20
          ? 'bg-red-500/25 text-red-300'
          : mins >= 12
            ? 'bg-amber-500/25 text-amber-300'
            : 'bg-white/10 text-white/80'
      )}
    >
      <Timer className="h-3.5 w-3.5" /> {formatElapsed(iso, nowMs)}
    </span>
  );
});
ElapsedTimerBadge.displayName = 'ElapsedTimerBadge';

interface KitchenTicketCardProps {
  ticket: KitchenOrderTicket;
  canUpdate: boolean;
  isBusy: boolean;
  onStartPreparing: (orderId: string) => void;
  onMarkReady: (orderId: string) => void;
}

const KitchenTicketCard: React.FC<KitchenTicketCardProps> = React.memo(
  ({ ticket, canUpdate, isBusy, onStartPreparing, onMarkReady }) => {
    const refTime = ticket.acceptedAt || ticket.createdAt;

    return (
      <article
        className={cn(
          'rounded-[var(--df-radius-md)] bg-[#1A1816] border p-4 flex flex-col justify-between gap-4',
          ticket.status === 'PREPARING'
            ? 'border-[var(--df-accent)]/70'
            : ticket.status === 'READY'
              ? 'border-emerald-500/50'
              : 'border-white/15'
        )}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-[var(--df-radius-sm)] bg-[var(--df-accent)] text-white text-xs font-bold">
                Table {ticket.tableNumber}
              </span>
              <h3 className="font-mono text-base font-bold text-white mt-2">{ticket.orderNumber}</h3>
            </div>

            <div className="text-right">
              <ElapsedTimerBadge iso={refTime} />
              <p className="font-mono text-[11px] text-white/50 mt-1">
                {new Date(ticket.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>

          <ul className="mt-4 pt-3 border-t border-white/10 space-y-2.5">
            {ticket.items.map((item) => (
              <li key={item.itemId} className="text-sm flex items-start gap-2.5">
                <span className="px-2 py-0.5 rounded bg-white/15 text-[#FFAB91] font-mono font-bold text-xs shrink-0">
                  {item.quantity}×
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-white leading-snug">
                    {item.itemName}
                    {item.variantName && <span className="text-white/65 font-normal"> · {item.variantName}</span>}
                  </p>
                  {item.options.length > 0 && (
                    <p className="text-xs text-white/65 mt-0.5">+ {item.options.join(', ')}</p>
                  )}
                  {item.specialInstructions && (
                    <p className="text-xs text-amber-300 font-medium mt-1">
                      Note: {item.specialInstructions}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {ticket.specialNotes && (
            <div className="mt-3 p-2.5 rounded-[var(--df-radius-sm)] bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 font-medium">
              Order Note: {ticket.specialNotes}
            </div>
          )}
        </div>

        {/* Permitted Action Controls — backend-authoritative, never optimistic */}
        {canUpdate && ticket.status === 'ACCEPTED' && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onStartPreparing(ticket.orderId)}
            className="w-full h-12 rounded-[var(--df-radius-pill)] bg-[var(--df-accent)] hover:bg-[var(--df-accent-hover)] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Flame className="h-4 w-4" /> {isBusy ? 'Updating…' : 'Start Preparing'}
          </button>
        )}

        {canUpdate && ticket.status === 'PREPARING' && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onMarkReady(ticket.orderId)}
            className="w-full h-12 rounded-[var(--df-radius-pill)] bg-emerald-500 hover:bg-emerald-600 text-[#052E16] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" /> {isBusy ? 'Updating…' : 'Mark Ready'}
          </button>
        )}

        {ticket.status === 'READY' && (
          <div className="h-10 rounded-[var(--df-radius-pill)] bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-semibold flex items-center justify-center">
            Waiting for Waiter Pickup
          </div>
        )}
      </article>
    );
  }
);
KitchenTicketCard.displayName = 'KitchenTicketCard';

export const KitchenDisplayPage: React.FC = () => {
  const { hasAnyPermission } = useAuth();
  const { tenantId, branchId } = useTenantBranch();
  const { notify } = useToast();
  const qc = useQueryClient();

  const canUpdate = hasAnyPermission([PERMISSIONS.KITCHEN_UPDATE, PERMISSIONS.ORDER_MANAGE]);

  const [inflightIds, setInflightIds] = useState<Set<string>>(new Set());
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: queue = [], isLoading, error, refetch, isFetching, dataUpdatedAt } = useQuery({
    queryKey: ['kitchen-queue'],
    queryFn: kitchenApi.getQueue,
    refetchInterval: 10000,
    retry: false,
  });

  const activeBranchId = branchId || queue[0]?.branchId || null;
  const topics = useMemo(() => {
    if (!tenantId || !activeBranchId) return [];
    return [`/topic/tenant/${tenantId}/branch/${activeBranchId}/kitchen`];
  }, [tenantId, activeBranchId]);

  const handleRealtimeSync = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['kitchen-queue'] });
  }, [qc]);

  const wsState = useRealtimeTopic(
    topics,
    topics.length > 0,
    'staff',
    handleRealtimeSync,
    handleRealtimeSync
  );

  const lockTicket = useCallback((id: string) => {
    setInflightIds((s) => new Set(s).add(id));
  }, []);

  const unlockTicket = useCallback((id: string) => {
    setInflightIds((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
  }, []);

  // Never optimistically move a ticket before backend confirms
  const prepareMutation = useMutation({
    mutationFn: (orderId: string) => kitchenApi.startPreparing(orderId),
    onMutate: (orderId) => {
      setActionError(null);
      lockTicket(orderId);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kitchen-queue'] });
      notify({ title: 'Ticket moved to Preparing', tone: 'success' });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Backend rejected preparation transition.');
    },
    onSettled: (_, __, orderId) => unlockTicket(orderId),
  });

  const readyMutation = useMutation({
    mutationFn: (orderId: string) => kitchenApi.markReady(orderId),
    onMutate: (orderId) => {
      setActionError(null);
      lockTicket(orderId);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kitchen-queue'] });
      notify({ title: 'Ticket marked Ready for pickup', tone: 'success' });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Backend rejected ready transition.');
    },
    onSettled: (_, __, orderId) => unlockTicket(orderId),
  });

  const handleStartPreparing = useCallback(
    (orderId: string) => {
      if (inflightIds.has(orderId)) return;
      prepareMutation.mutate(orderId);
    },
    [inflightIds, prepareMutation]
  );

  const handleMarkReady = useCallback(
    (orderId: string) => {
      if (inflightIds.has(orderId)) return;
      readyMutation.mutate(orderId);
    },
    [inflightIds, readyMutation]
  );

  // Oldest tickets first within every column so longest-waiting orders stay at the top
  const columns = useMemo(() => {
    const byOldest = (a: KitchenOrderTicket, b: KitchenOrderTicket) =>
      new Date(a.acceptedAt || a.createdAt).getTime() - new Date(b.acceptedAt || b.createdAt).getTime();

    return [
      {
        id: 'ACCEPTED',
        title: 'Accepted Queue',
        accent: 'border-amber-400/50 text-amber-300',
        tickets: queue.filter((t) => t.status === 'ACCEPTED').sort(byOldest),
      },
      {
        id: 'PREPARING',
        title: 'Preparing',
        accent: 'border-[var(--df-accent)] text-[#FF8A65]',
        tickets: queue.filter((t) => t.status === 'PREPARING').sort(byOldest),
      },
      {
        id: 'READY',
        title: 'Ready for Pickup',
        accent: 'border-emerald-400/50 text-emerald-300',
        tickets: queue.filter((t) => t.status === 'READY').sort(byOldest),
      },
    ];
  }, [queue]);

  const lastSyncedLabel = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : null;

  return (
    <div className="space-y-5">
      {/* KDS Operational Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="df-type-section text-white">Kitchen Queue</h1>
          <p className="text-xs text-white/60 mt-0.5">
            {queue.length} active ticket{queue.length === 1 ? '' : 's'} across preparation stages
            {lastSyncedLabel ? ` · Synced ${lastSyncedLabel}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--df-radius-pill)] text-xs font-semibold border',
              wsState === 'CONNECTED'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                : 'bg-amber-500/15 text-amber-300 border-amber-400/35'
            )}
          >
            {wsState === 'CONNECTED' ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {wsState === 'CONNECTED'
              ? 'KDS Live'
              : wsState === 'RECONNECTING'
                ? 'Reconnecting…'
                : 'Polling 10s'}
          </span>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-9 px-3.5 rounded-[var(--df-radius-pill)] bg-white/10 hover:bg-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} /> Sync Now
          </button>
        </div>
      </div>

      {wsState === 'RECONNECTING' && (
        <div
          role="status"
          className="rounded-[var(--df-radius-md)] bg-amber-500/15 border border-amber-400/40 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Live kitchen stream interrupted — automatically reconnecting and refreshing authoritative queue on restore.
        </div>
      )}

      {(error || actionError) && (
        <ErrorState
          title="Kitchen sync issue"
          message={actionError || (error instanceof Error ? error.message : 'Unable to load kitchen queue.')}
          onRetry={() => refetch()}
        />
      )}

      {isLoading ? (
        <PageSkeleton rows={3} />
      ) : queue.length === 0 ? (
        <div className="rounded-[var(--df-radius-lg)] bg-[#1A1816] border border-white/10 p-14 text-center">
          <ChefHat className="h-9 w-9 text-[var(--df-accent)] mx-auto mb-3" />
          <h2 className="df-type-subheading text-white">Kitchen rail is clear</h2>
          <p className="text-xs text-white/60 mt-1.5 max-w-sm mx-auto">
            Accepted table orders will stream straight to this display automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {columns.map((col) => (
            <section
              key={col.id}
              aria-label={col.title}
              className="rounded-[var(--df-radius-lg)] bg-white/[0.03] border border-white/10 p-4 space-y-4"
            >
              <div className={cn('pb-3 border-b flex items-center justify-between', col.accent)}>
                <h2 className="text-sm font-bold uppercase tracking-wider">{col.title}</h2>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white/10 text-white">
                  {col.tickets.length}
                </span>
              </div>

              {col.tickets.length === 0 ? (
                <p className="py-8 text-center text-xs text-white/40">No tickets in {col.title.toLowerCase()}</p>
              ) : (
                <div className="space-y-3">
                  {col.tickets.map((ticket) => (
                    <KitchenTicketCard
                      key={ticket.orderId}
                      ticket={ticket}
                      canUpdate={canUpdate}
                      isBusy={inflightIds.has(ticket.orderId)}
                      onStartPreparing={handleStartPreparing}
                      onMarkReady={handleMarkReady}
                    />
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
