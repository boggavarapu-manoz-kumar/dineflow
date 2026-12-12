import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Edit3,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { TextareaField } from '@/components/shared/FormControls';
import { useToast } from '@/app/providers/ToastProvider';
import { ApiError } from '@/lib/api/client';
import { customerApi, formatMoney, type CustomerMenuItem } from './customerApi';
import { useCustomerSession } from './CustomerSessionContext';
import { DishDetailDrawer } from './DishDetailDrawer';

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ord-${crypto.randomUUID()}`;
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const CustomerCartPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { notify } = useToast();
  const { hasActiveSession, clearSession } = useCustomerSession();

  const [specialNotes, setSpecialNotes] = useState('');
  const [priceUpdatedWarning, setPriceUpdatedWarning] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [editingCartItemId, setEditingCartItemId] = useState<string | null>(null);
  const [editingDish, setEditingDish] = useState<CustomerMenuItem | null>(null);

  // Stable idempotency key per cart revision to prevent duplicate orders on retries/double-taps
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());
  const submittingLockRef = useRef(false);

  const { data: cart, isLoading, error, refetch } = useQuery({
    queryKey: ['customer-cart'],
    queryFn: customerApi.getCart,
    enabled: hasActiveSession,
    retry: false,
  });

  const { data: menu } = useQuery({
    queryKey: ['customer-menu'],
    queryFn: customerApi.getMenu,
    enabled: hasActiveSession,
    retry: false,
  });

  const handleAuthError = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      clearSession();
      navigate('/customer/entry?reason=expired', { replace: true });
      return true;
    }
    return false;
  };

  const updateQtyMutation = useMutation({
    mutationFn: ({ cartItemId, quantity }: { cartItemId: string; quantity: number }) =>
      customerApi.updateCartItemQuantity(cartItemId, quantity),
    onSuccess: (updated) => {
      idempotencyKeyRef.current = generateIdempotencyKey();
      setPriceUpdatedWarning(null);
      qc.setQueryData(['customer-cart'], updated);
    },
    onError: (err) => {
      if (handleAuthError(err)) return;
      notify({ title: 'Could not update quantity', description: err instanceof Error ? err.message : undefined, tone: 'error' });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (cartItemId: string) => customerApi.removeCartItem(cartItemId),
    onSuccess: (updated) => {
      idempotencyKeyRef.current = generateIdempotencyKey();
      setPriceUpdatedWarning(null);
      qc.setQueryData(['customer-cart'], updated);
    },
    onError: (err) => {
      if (handleAuthError(err)) return;
      notify({ title: 'Could not remove item', description: err instanceof Error ? err.message : undefined, tone: 'error' });
    },
  });

  const replaceCustomizedMutation = useMutation({
    mutationFn: async (selection: {
      menuItemId: string;
      variantId: string | null;
      optionIds: string[];
      quantity: number;
      specialInstructions: string;
    }) => {
      if (editingCartItemId) {
        await customerApi.removeCartItem(editingCartItemId);
      }
      return customerApi.addCartItem(selection);
    },
    onSuccess: (updated) => {
      idempotencyKeyRef.current = generateIdempotencyKey();
      qc.setQueryData(['customer-cart'], updated);
      setEditingCartItemId(null);
      setEditingDish(null);
      notify({ title: 'Dish customization updated', tone: 'success' });
    },
    onError: (err) => {
      if (handleAuthError(err)) return;
      notify({ title: 'Update failed', description: err instanceof Error ? err.message : undefined, tone: 'error' });
    },
  });

  const submitOrderMutation = useMutation({
    mutationFn: async () => {
      if (!cart) throw new Error('Cart is not loaded.');
      return customerApi.submitOrder(
        {
          specialNotes: specialNotes.trim() || undefined,
          expectedGrandTotal: cart.grandTotal,
        },
        idempotencyKeyRef.current
      );
    },
    onSuccess: (order) => {
      submittingLockRef.current = false;
      idempotencyKeyRef.current = generateIdempotencyKey();
      qc.invalidateQueries({ queryKey: ['customer-cart'] });
      qc.invalidateQueries({ queryKey: ['customer-orders'] });
      notify({ title: `Order ${order.orderNumber} placed`, tone: 'success' });
      navigate(`/customer/orders/${order.orderId}?placed=1`, { replace: true });
    },
    onError: async (err) => {
      submittingLockRef.current = false;
      if (handleAuthError(err)) return;
      if (
        err instanceof ApiError &&
        (err.status === 409 || err.errorCode === 'PRICE_MISMATCH' || err.errorCode === 'CART_PRICE_CHANGED')
      ) {
        setPriceUpdatedWarning(
          err.message ||
            'Menu prices or availability changed on the server. Your cart has been refreshed — please review the updated total and confirm.'
        );
        idempotencyKeyRef.current = generateIdempotencyKey();
        await refetch();
      } else {
        setSubmitError(err instanceof Error ? err.message : 'Unable to place your order. Please try again.');
      }
    },
  });

  const menuItemMap = useMemo(() => {
    const map = new Map<string, CustomerMenuItem>();
    for (const cat of menu?.categories ?? []) {
      for (const item of cat.items) map.set(item.id, item);
    }
    return map;
  }, [menu]);

  const hasUnavailableItems = Boolean(cart?.items.some((i) => !i.isAvailable));

  const handlePlaceOrder = () => {
    if (submittingLockRef.current || submitOrderMutation.isPending || hasUnavailableItems) return;
    submittingLockRef.current = true;
    setSubmitError(null);
    setPriceUpdatedWarning(null);
    submitOrderMutation.mutate();
  };

  if (!hasActiveSession) {
    return (
      <div className="py-8">
        <EmptyState
          title="Dining session expired"
          description="Scan your table QR code to resume your cart and place an order."
          action={
            <Link to="/customer/entry?reason=expired">
              <Button variant="accent" size="md">
                Return to Table QR Entry
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (isLoading) return <PageSkeleton rows={3} />;

  if (error) {
    if (error instanceof ApiError && error.status === 401) {
      return (
        <div className="py-8">
          <EmptyState
            title="Dining session expired"
            description="Your session timed out. Please re-enter from your table QR code."
            action={
              <Button
                variant="accent"
                size="md"
                onClick={() => {
                  clearSession();
                  navigate('/customer/entry?reason=expired', { replace: true });
                }}
              >
                Resume Session
              </Button>
            }
          />
        </div>
      );
    }
    return (
      <ErrorState
        title="Unable to load cart"
        message={error instanceof Error ? error.message : 'Network error'}
        onRetry={() => refetch()}
      />
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="py-8">
        <EmptyState
          icon={<ShoppingBag className="h-5 w-5 text-[var(--df-accent)]" />}
          title="Your table cart is empty"
          description="Browse the digital menu to add dishes, variants, and add-ons for your table."
          action={
            <Link to="/customer/menu">
              <Button variant="accent" size="md">
                Browse Digital Menu
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link
            to="/customer/menu"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Menu
          </Link>
          <h1 className="df-type-section text-[var(--df-ink-primary)] mt-1">Review & Place Order</h1>
        </div>
        <StatusBadge tone="accent">Table {cart.tableNumber}</StatusBadge>
      </div>

      {priceUpdatedWarning && (
        <div
          role="alert"
          className="rounded-[var(--df-radius-md)] bg-amber-50 border border-amber-300 p-4 flex items-start gap-3 text-xs text-amber-950"
        >
          <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <span>{priceUpdatedWarning}</span>
        </div>
      )}

      {hasUnavailableItems && (
        <div
          role="alert"
          className="rounded-[var(--df-radius-md)] bg-red-50 border border-red-200 p-4 text-xs text-red-800"
        >
          One or more items in your cart are currently unavailable. Remove them before placing your order.
        </div>
      )}

      {submitError && <ErrorState title="Order could not be placed" message={submitError} />}

      {/* Cart Items */}
      <div className="rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] divide-y divide-[var(--df-border-subtle)]">
        {cart.items.map((item) => {
          const catalogDish = menuItemMap.get(item.menuItemId);
          return (
            <div key={item.cartItemId} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm font-semibold text-[var(--df-ink-primary)]">
                      {item.itemName}
                    </h2>
                    {!item.isAvailable && <StatusBadge tone="danger">Unavailable</StatusBadge>}
                  </div>
                  {item.variantName && (
                    <p className="text-xs text-[var(--df-ink-secondary)] mt-0.5">
                      Variant: {item.variantName}
                    </p>
                  )}
                  {item.selectedOptions.length > 0 && (
                    <p className="text-xs text-[var(--df-ink-muted)] mt-0.5">
                      Add-ons:{' '}
                      {item.selectedOptions
                        .map((o) =>
                          o.additionalPrice > 0
                            ? `${o.optionName} (+${formatMoney(o.additionalPrice, cart.currencyCode)})`
                            : o.optionName
                        )
                        .join(', ')}
                    </p>
                  )}
                  {item.specialInstructions && (
                    <p className="text-xs text-[var(--df-ink-secondary)] italic mt-1">
                      Note: {item.specialInstructions}
                    </p>
                  )}
                </div>

                <span className="font-mono text-sm font-semibold text-[var(--df-ink-primary)] shrink-0">
                  {formatMoney(item.lineTotal, cart.currencyCode)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center rounded-[var(--df-radius-pill)] border border-[var(--df-border-strong)] bg-[var(--df-bg-ivory)] h-9">
                  <button
                    type="button"
                    aria-label={`Decrease quantity of ${item.itemName}`}
                    disabled={updateQtyMutation.isPending || removeMutation.isPending}
                    onClick={() =>
                      item.quantity <= 1
                        ? removeMutation.mutate(item.cartItemId)
                        : updateQtyMutation.mutate({ cartItemId: item.cartItemId, quantity: item.quantity - 1 })
                    }
                    className="h-9 w-9 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-7 text-center font-mono text-xs font-semibold">{item.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Increase quantity of ${item.itemName}`}
                    disabled={updateQtyMutation.isPending}
                    onClick={() =>
                      updateQtyMutation.mutate({ cartItemId: item.cartItemId, quantity: item.quantity + 1 })
                    }
                    className="h-9 w-9 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {catalogDish && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCartItemId(item.cartItemId);
                        setEditingDish(catalogDish);
                      }}
                      className="text-xs font-medium text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)] inline-flex items-center gap-1 px-2 py-1 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${item.itemName}`}
                    onClick={() => removeMutation.mutate(item.cartItemId)}
                    className="text-xs font-medium text-red-700 hover:text-red-800 inline-flex items-center gap-1 px-2 py-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Special Order Notes */}
      <TextareaField
        id="order-notes"
        label="Order Notes for Kitchen (Optional)"
        placeholder="e.g. Serve starters first, allergies"
        maxLength={512}
        value={specialNotes}
        onChange={(e) => setSpecialNotes(e.target.value)}
      />

      {/* Server-Authoritative Pricing Summary */}
      <section
        aria-label="Order price summary"
        className="rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-5 space-y-2.5 text-sm"
      >
        <div className="flex justify-between text-[var(--df-ink-secondary)]">
          <span>Item Subtotal</span>
          <span className="font-mono">{formatMoney(cart.subtotal, cart.currencyCode)}</span>
        </div>
        <div className="flex justify-between text-[var(--df-ink-secondary)]">
          <span>Tax ({cart.taxPercentage}%)</span>
          <span className="font-mono">{formatMoney(cart.taxAmount, cart.currencyCode)}</span>
        </div>
        <div className="flex justify-between text-[var(--df-ink-secondary)]">
          <span>Service Charge ({cart.serviceChargePercentage}%)</span>
          <span className="font-mono">{formatMoney(cart.serviceChargeAmount, cart.currencyCode)}</span>
        </div>
        <div className="pt-3 border-t border-[var(--df-border-subtle)] flex justify-between text-base font-semibold text-[var(--df-ink-primary)]">
          <span>Total Payable</span>
          <span className="font-mono">{formatMoney(cart.grandTotal, cart.currencyCode)}</span>
        </div>
      </section>

      <Button
        variant="accent"
        size="lg"
        disabled={submitOrderMutation.isPending || hasUnavailableItems}
        onClick={handlePlaceOrder}
        className="w-full"
      >
        {submitOrderMutation.isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Sending to Kitchen…
          </>
        ) : (
          <>
            Confirm & Place Order · {formatMoney(cart.grandTotal, cart.currencyCode)}{' '}
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </Button>

      <DishDetailDrawer
        item={editingDish}
        currencyCode={cart.currencyCode}
        submitting={replaceCustomizedMutation.isPending}
        onClose={() => {
          setEditingDish(null);
          setEditingCartItemId(null);
        }}
        onAddToCart={(sel) => replaceCustomizedMutation.mutate(sel)}
      />
    </div>
  );
};
