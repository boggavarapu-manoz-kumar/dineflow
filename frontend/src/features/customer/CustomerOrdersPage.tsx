import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { customerApi, formatMoney } from './customerApi';
import { useCustomerSession } from './CustomerSessionContext';

export const CustomerOrdersPage: React.FC = () => {
  const { hasActiveSession } = useCustomerSession();

  const { data: orders = [], isLoading, error, refetch } = useQuery({
    queryKey: ['customer-orders'],
    queryFn: customerApi.getOrders,
    enabled: hasActiveSession,
    retry: false,
  });

  if (!hasActiveSession) {
    return (
      <div className="py-8">
        <EmptyState
          title="Start your table session"
          description="Scan your table QR code to view orders placed during your session."
          action={
            <Link to="/customer/entry">
              <Button variant="accent" size="md">
                Table QR Entry
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (isLoading) return <PageSkeleton rows={3} />;
  if (error) {
    return (
      <ErrorState
        title="Unable to load order history"
        message={error instanceof Error ? error.message : 'Network error'}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-5 pb-10">
      <div className="flex items-center justify-between">
        <h1 className="df-type-section text-[var(--df-ink-primary)]">Your Table Orders</h1>
        <Link to="/customer/menu">
          <Button variant="outline" size="sm">
            Menu
          </Button>
        </Link>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-5 w-5 text-[var(--df-accent)]" />}
          title="No orders placed yet"
          description="Once you submit an order from your cart, you can track its live progress here."
          action={
            <Link to="/customer/menu">
              <Button variant="accent" size="md">
                Explore Menu
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Link
              key={order.orderId}
              to={`/customer/orders/${order.orderId}`}
              className="block rounded-[var(--df-radius-md)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-4 hover:border-[var(--df-border-strong)] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-[var(--df-ink-primary)]">
                  {order.orderNumber}
                </span>
                <StatusBadge
                  tone={
                    order.status === 'CANCELLED'
                      ? 'danger'
                      : order.status === 'SERVED'
                        ? 'success'
                        : 'accent'
                  }
                >
                  {order.status}
                </StatusBadge>
              </div>
              <p className="text-xs text-[var(--df-ink-secondary)] mt-1.5">
                {order.items.map((i) => `${i.quantity}× ${i.itemName}`).join(', ')}
              </p>
              <div className="mt-3 pt-2.5 border-t border-[var(--df-border-subtle)] flex items-center justify-between text-xs">
                <span className="text-[var(--df-ink-muted)]">
                  {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className="font-mono font-semibold text-[var(--df-ink-primary)] inline-flex items-center gap-1">
                  {formatMoney(order.grandTotal, order.currencyCode)}
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--df-accent)]" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
