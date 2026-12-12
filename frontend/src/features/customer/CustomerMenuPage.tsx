import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Leaf, Plus, Search, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { useToast } from '@/app/providers/ToastProvider';
import { ApiError } from '@/lib/api/client';
import {
  customerApi,
  formatMoney,
  resolvePublicImageUrl,
  type CustomerMenuItem,
} from './customerApi';
import { useCustomerSession } from './CustomerSessionContext';
import { DishDetailDrawer } from './DishDetailDrawer';
import { cn } from '@/design-system/cn';

export const CustomerMenuPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { notify } = useToast();
  const { hasActiveSession, clearSession } = useCustomerSession();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [activeDish, setActiveDish] = useState<CustomerMenuItem | null>(null);

  const {
    data: menu,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['customer-menu'],
    queryFn: customerApi.getMenu,
    enabled: hasActiveSession,
    retry: false,
  });

  const { data: cart } = useQuery({
    queryKey: ['customer-cart'],
    queryFn: customerApi.getCart,
    enabled: hasActiveSession && Boolean(menu),
    retry: false,
  });

  const addCartMutation = useMutation({
    mutationFn: customerApi.addCartItem,
    onSuccess: (updatedCart) => {
      qc.setQueryData(['customer-cart'], updatedCart);
      setActiveDish(null);
      notify({ title: 'Added to your order', tone: 'success' });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 401) {
        clearSession();
        navigate('/customer/entry?reason=expired', { replace: true });
        return;
      }
      notify({
        title: 'Could not add item',
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    },
  });

  const visibleCategories = useMemo(() => {
    if (!menu) return [];
    const q = searchQuery.trim().toLowerCase();
    return menu.categories
      .filter((cat) => selectedCategoryId === 'ALL' || cat.id === selectedCategoryId)
      .map((cat) => ({
        ...cat,
        items: cat.items.filter((item) => {
          if (vegOnly && item.dietaryClassification !== 'VEG' && item.dietaryClassification !== 'VEGAN') {
            return false;
          }
          if (!q) return true;
          return (
            item.name.toLowerCase().includes(q) ||
            (item.shortDescription || '').toLowerCase().includes(q)
          );
        }),
      }));
  }, [menu, selectedCategoryId, searchQuery, vegOnly]);

  const totalMatchingItems = useMemo(
    () => visibleCategories.reduce((sum, c) => sum + c.items.length, 0),
    [visibleCategories]
  );

  // Missing or expired guest session
  if (!hasActiveSession) {
    return (
      <div className="py-8">
        <EmptyState
          title="Start your table session"
          description="Your dining session is not active or has expired. Scan your table QR code to browse the menu."
          action={
            <Link to="/customer/entry">
              <Button variant="accent" size="md">
                Go to Table QR Entry
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (isLoading) {
    return <PageSkeleton rows={4} />;
  }

  if (error) {
    const isAuthErr = error instanceof ApiError && (error.status === 401 || error.status === 403);
    if (isAuthErr) {
      return (
        <div className="py-8">
          <EmptyState
            title="Dining session expired"
            description="Please check in again from your table QR code to continue browsing the menu."
            action={
              <Button
                variant="accent"
                size="md"
                onClick={() => {
                  clearSession();
                  navigate('/customer/entry?reason=expired', { replace: true });
                }}
              >
                Resume Table Session
              </Button>
            }
          />
        </div>
      );
    }

    return (
      <div className="py-6">
        <ErrorState
          title="Unable to load digital menu"
          message={error instanceof Error ? error.message : 'Network connection interrupted.'}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  if (!menu || menu.categories.length === 0) {
    return (
      <div className="py-8">
        <EmptyState
          title="Menu currently unavailable"
          description="This restaurant has not published any active menu categories yet. Please check with your server."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-24">
      {/* Restaurant Identity Header */}
      <section className="rounded-[var(--df-radius-lg)] bg-[var(--df-bg-near-black)] text-[var(--df-ink-on-dark)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="df-type-label text-[var(--df-accent)]">Digital Menu</p>
            <h1 className="df-type-section text-[var(--df-ink-on-dark)] mt-1">
              {menu.restaurantName}
            </h1>
          </div>
          <StatusBadge tone="accent">Table {menu.tableNumber}</StatusBadge>
        </div>
        <p className="text-xs text-[var(--df-ink-on-dark-muted)] mt-2">
          Prices in {menu.currencyCode}
          {menu.taxPercentage > 0 ? ` · ${menu.taxPercentage}% Tax` : ''}
          {menu.serviceChargePercentage > 0 ? ` · ${menu.serviceChargePercentage}% Service` : ''}
        </p>
      </section>

      {/* Search & Veg Filter */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[var(--df-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search dishes…"
            aria-label="Search menu dishes"
            className="w-full h-11 pl-10 pr-4 rounded-[var(--df-radius-pill)] bg-[var(--df-bg-surface)] border border-[var(--df-border-strong)] text-sm text-[var(--df-ink-primary)] placeholder:text-[var(--df-ink-muted)] focus:outline-none focus:border-[var(--df-ink-primary)]"
          />
        </div>
        <button
          type="button"
          onClick={() => setVegOnly((v) => !v)}
          aria-pressed={vegOnly}
          className={cn(
            'h-11 px-3.5 rounded-[var(--df-radius-pill)] border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer',
            vegOnly
              ? 'bg-emerald-700 text-white border-emerald-700'
              : 'bg-[var(--df-bg-surface)] text-[var(--df-ink-primary)] border-[var(--df-border-strong)]'
          )}
        >
          <Leaf className="h-3.5 w-3.5" /> Veg
        </button>
      </div>

      {/* Category Navigation Rail */}
      <nav aria-label="Menu categories" className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedCategoryId('ALL')}
          aria-pressed={selectedCategoryId === 'ALL'}
          className={cn(
            'h-10 px-4 rounded-[var(--df-radius-pill)] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer',
            selectedCategoryId === 'ALL'
              ? 'bg-[var(--df-bg-near-black)] text-white'
              : 'bg-[var(--df-bg-surface)] text-[var(--df-ink-secondary)] border border-[var(--df-border-subtle)]'
          )}
        >
          All Categories
        </button>
        {menu.categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategoryId(cat.id)}
            aria-pressed={selectedCategoryId === cat.id}
            className={cn(
              'h-10 px-4 rounded-[var(--df-radius-pill)] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer',
              selectedCategoryId === cat.id
                ? 'bg-[var(--df-bg-near-black)] text-white'
                : 'bg-[var(--df-bg-surface)] text-[var(--df-ink-secondary)] border border-[var(--df-border-subtle)]'
            )}
          >
            {cat.name}
          </button>
        ))}
      </nav>

      {/* Menu Content */}
      {totalMatchingItems === 0 ? (
        <EmptyState
          title="No matching dishes"
          description="Try clearing your search or selecting another category."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setVegOnly(false);
                setSelectedCategoryId('ALL');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {visibleCategories
            .filter((c) => c.items.length > 0)
            .map((category) => (
              <section key={category.id} aria-labelledby={`cat-${category.id}`} className="space-y-3">
                <div className="flex items-baseline justify-between gap-2 border-b border-[var(--df-border-subtle)] pb-2">
                  <h2 id={`cat-${category.id}`} className="df-type-subheading text-[var(--df-ink-primary)]">
                    {category.name}
                  </h2>
                  <span className="font-mono text-[11px] text-[var(--df-ink-muted)]">
                    {category.items.length} item{category.items.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="space-y-3">
                  {category.items.map((item) => {
                    const img = resolvePublicImageUrl(item.primaryImageUrl);
                    const hasCustomization =
                      (item.variants?.length ?? 0) > 0 || (item.optionGroups?.length ?? 0) > 0;

                    return (
                      <article
                        key={item.id}
                        className={cn(
                          'rounded-[var(--df-radius-md)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-4 flex gap-3.5 transition-colors',
                          !item.isAvailable && 'opacity-65'
                        )}
                      >
                        {/* Dish Info */}
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <StatusBadge
                                tone={
                                  item.dietaryClassification === 'VEG' || item.dietaryClassification === 'VEGAN'
                                    ? 'success'
                                    : 'neutral'
                                }
                              >
                                {item.dietaryClassification.replace(/_/g, ' ')}
                              </StatusBadge>
                              {item.preparationTimeMinutes && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--df-ink-muted)]">
                                  <Clock className="h-3 w-3" /> {item.preparationTimeMinutes}m
                                </span>
                              )}
                            </div>

                            <h3 className="text-sm font-semibold text-[var(--df-ink-primary)] mt-2">
                              {item.name}
                            </h3>
                            {item.shortDescription && (
                              <p className="text-xs text-[var(--df-ink-secondary)] mt-1 line-clamp-2 leading-relaxed">
                                {item.shortDescription}
                              </p>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2">
                            <div className="flex items-baseline gap-2">
                              <span className="font-mono text-sm font-semibold text-[var(--df-ink-primary)]">
                                {formatMoney(item.effectivePrice, menu.currencyCode)}
                              </span>
                              {item.isBranchPriceOverridden &&
                                item.originalBasePrice != null &&
                                item.originalBasePrice !== item.effectivePrice && (
                                  <span className="font-mono text-xs text-[var(--df-ink-muted)] line-through">
                                    {formatMoney(item.originalBasePrice, menu.currencyCode)}
                                  </span>
                                )}
                            </div>

                            {item.isAvailable ? (
                              <Button
                                variant={hasCustomization ? 'outline' : 'accent'}
                                size="sm"
                                onClick={() => setActiveDish(item)}
                                aria-label={`${hasCustomization ? 'Customize' : 'Add'} ${item.name}`}
                              >
                                <Plus className="h-3.5 w-3.5" />
                                {hasCustomization ? 'Customize' : 'Add'}
                              </Button>
                            ) : (
                              <StatusBadge tone="danger">Unavailable</StatusBadge>
                            )}
                          </div>
                        </div>

                        {/* Dish Thumbnail */}
                        <div className="h-24 w-24 rounded-[var(--df-radius-sm)] overflow-hidden bg-[var(--df-bg-cream)] border border-[var(--df-border-subtle)] shrink-0 flex items-center justify-center">
                          {img ? (
                            <img
                              src={img}
                              alt={item.name}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <UtensilsCrossed className="h-5 w-5 text-[var(--df-ink-muted)]" aria-hidden="true" />
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
        </div>
      )}

      {/* Floating Cart Bar (when items exist in server cart) */}
      {cart && cart.totalItemCount > 0 && (
        <div className="fixed bottom-4 inset-x-4 z-30 max-w-lg mx-auto">
          <div className="rounded-[var(--df-radius-pill)] bg-[var(--df-bg-near-black)] text-[var(--df-ink-on-dark)] px-5 py-3 shadow-[var(--df-shadow-lg)] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm">
              <ShoppingBag className="h-4 w-4 text-[var(--df-accent)]" />
              <span className="font-semibold">
                {cart.totalItemCount} item{cart.totalItemCount === 1 ? '' : 's'}
              </span>
              <span className="text-white/50">·</span>
              <span className="font-mono font-semibold">
                {formatMoney(cart.grandTotal, cart.currencyCode)}
              </span>
            </div>
            <Link
              to="/customer/cart"
              className="px-4 py-1.5 rounded-[var(--df-radius-pill)] bg-[var(--df-accent)] text-white text-xs font-semibold hover:bg-[var(--df-accent-hover)]"
            >
              View Cart
            </Link>
          </div>
        </div>
      )}

      {/* Dish Customization & Detail Drawer */}
      <DishDetailDrawer
        item={activeDish}
        currencyCode={menu.currencyCode}
        submitting={addCartMutation.isPending}
        onClose={() => setActiveDish(null)}
        onAddToCart={(selection) => addCartMutation.mutate(selection)}
      />
    </div>
  );
};
