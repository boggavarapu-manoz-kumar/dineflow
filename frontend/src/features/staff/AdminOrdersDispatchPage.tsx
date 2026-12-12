import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, RefreshCw, UserCheck, UserMinus } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { PERMISSIONS } from '@/lib/permissions/rbac';
import { Button } from '@/components/ui/Button';
import { DataTable, SurfaceCard } from '@/components/shared/DataSurface';
import { ErrorState, LoadingSpinner, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { Drawer, Modal } from '@/components/shared/Overlay';
import { TextField } from '@/components/shared/FormControls';
import { formatMoney, type CustomerOrderResponse } from '@/features/customer/customerApi';
import { waiterApi } from './waiterApi';

export const AdminOrdersDispatchPage: React.FC = () => {
  const { hasAnyPermission } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();

  const canAssign = hasAnyPermission([PERMISSIONS.WAITER_ASSIGN, PERMISSIONS.ORDER_MANAGE]);

  const [assignTarget, setAssignTarget] = useState<CustomerOrderResponse | null>(null);
  const [waiterIdInput, setWaiterIdInput] = useState('');
  const [assignReason, setAssignReason] = useState('');
  const [historyOrderId, setHistoryOrderId] = useState<string | null>(null);

  const { data: orders = [], isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['admin-dispatch-queue'],
    queryFn: waiterApi.getDispatchQueue,
    retry: false,
  });

  const { data: history = [], isLoading: historyLoading } = useQuery({
    queryKey: ['order-assignment-history', historyOrderId],
    queryFn: () => waiterApi.getAssignmentHistory(historyOrderId!),
    enabled: Boolean(historyOrderId),
  });

  const assignMutation = useMutation({
    mutationFn: () => waiterApi.assignOrder(assignTarget!.orderId, waiterIdInput.trim(), assignReason.trim()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-dispatch-queue'] });
      setAssignTarget(null);
      setWaiterIdInput('');
      setAssignReason('');
      notify({ title: 'Waiter assigned to order', tone: 'success' });
    },
    onError: (err) => notify({ title: 'Assignment failed', description: err instanceof Error ? err.message : undefined, tone: 'error' }),
  });

  const unassignMutation = useMutation({
    mutationFn: (orderId: string) => waiterApi.unassignOrder(orderId, 'Unassigned by manager'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-dispatch-queue'] });
      notify({ title: 'Waiter unassigned', tone: 'info' });
    },
  });

  if (isLoading) return <PageSkeleton rows={3} />;
  if (error) {
    return (
      <ErrorState
        title="Unable to load dispatch queue"
        message={error instanceof Error ? error.message : 'Network error'}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="df-type-label text-[var(--df-accent)]">Floor Coordination</span>
          <h1 className="df-type-section text-[var(--df-ink-primary)] mt-1">
            Orders & Waiter Dispatch
          </h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      <SurfaceCard title="Branch Dispatch Queue" subtitle="Assign or reassign waiters and inspect audit history">
        <DataTable
          rows={orders}
          rowKey={(o) => o.orderId}
          emptyMessage="No active orders in the branch dispatch queue."
          columns={[
            {
              key: 'order',
              header: 'Order',
              render: (o) => (
                <div>
                  <p className="font-mono font-semibold">{o.orderNumber}</p>
                  <p className="text-xs text-[var(--df-ink-muted)]">Table {o.tableNumber}</p>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (o) => (
                <StatusBadge tone={o.status === 'READY' ? 'accent' : o.status === 'SERVED' ? 'success' : 'neutral'}>
                  {o.status}
                </StatusBadge>
              ),
            },
            {
              key: 'waiter',
              header: 'Assigned Waiter',
              render: (o) =>
                o.assignedWaiterId ? (
                  <span className="font-mono text-xs">{o.assignedWaiterId}</span>
                ) : (
                  <StatusBadge tone="warning">Unassigned</StatusBadge>
                ),
            },
            {
              key: 'total',
              header: 'Total',
              align: 'right',
              render: (o) => formatMoney(o.grandTotal, o.currencyCode),
            },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              render: (o) => (
                <div className="inline-flex items-center gap-1.5">
                  {canAssign && (
                    <button
                      type="button"
                      onClick={() => {
                        setAssignTarget(o);
                        setWaiterIdInput(o.assignedWaiterId || '');
                      }}
                      className="h-8 px-2.5 rounded border border-[var(--df-border-subtle)] text-xs font-medium inline-flex items-center gap-1 hover:border-[var(--df-ink-primary)] cursor-pointer"
                    >
                      <UserCheck className="h-3.5 w-3.5" /> Assign
                    </button>
                  )}
                  {canAssign && o.assignedWaiterId && (
                    <button
                      type="button"
                      aria-label={`Unassign waiter from ${o.orderNumber}`}
                      onClick={() => unassignMutation.mutate(o.orderId)}
                      className="h-8 w-8 rounded border border-red-200 text-red-700 flex items-center justify-center cursor-pointer"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`View assignment history for ${o.orderNumber}`}
                    onClick={() => setHistoryOrderId(o.orderId)}
                    className="h-8 w-8 rounded border border-[var(--df-border-subtle)] flex items-center justify-center cursor-pointer"
                  >
                    <History className="h-3.5 w-3.5" />
                  </button>
                </div>
              ),
            },
          ]}
        />
      </SurfaceCard>

      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={`Assign Waiter — ${assignTarget?.orderNumber || ''}`}
        description="Enter the authorized waiter UUID in this branch."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = waiterIdInput.trim();
            if (!trimmed) return;
            if (assignTarget?.assignedWaiterId && assignTarget.assignedWaiterId === trimmed) {
              notify({ title: 'Waiter is already assigned to this order', tone: 'info' });
              return;
            }
            assignMutation.mutate();
          }}
          className="space-y-4"
        >
          <TextField
            label="Waiter User ID (UUID)"
            placeholder="00000000-0000-0000-0000-000000000000"
            value={waiterIdInput}
            onChange={(e) => setWaiterIdInput(e.target.value)}
          />
          <TextField
            label="Reason (Optional)"
            placeholder="Shift handoff"
            value={assignReason}
            onChange={(e) => setAssignReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setAssignTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" size="sm" disabled={!waiterIdInput.trim() || assignMutation.isPending}>
              {assignMutation.isPending ? 'Assigning…' : 'Confirm Assignment'}
            </Button>
          </div>
        </form>
      </Modal>

      <Drawer
        open={Boolean(historyOrderId)}
        onClose={() => setHistoryOrderId(null)}
        title="Assignment Audit History"
      >
        {historyLoading ? (
          <LoadingSpinner label="Loading history…" />
        ) : history.length === 0 ? (
          <p className="text-xs text-[var(--df-ink-muted)]">No assignment events recorded for this order.</p>
        ) : (
          <ul className="divide-y divide-[var(--df-border-subtle)] text-xs">
            {history.map((h) => (
              <li key={h.id} className="py-3 space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold">{h.action}</span>
                  <span className="text-[var(--df-ink-muted)]">
                    {new Date(h.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-[var(--df-ink-secondary)]">Waiter: {h.waiterId}</p>
                {h.reason && <p className="text-[var(--df-ink-muted)]">Reason: {h.reason}</p>}
              </li>
            ))}
          </ul>
        )}
      </Drawer>
    </div>
  );
};
