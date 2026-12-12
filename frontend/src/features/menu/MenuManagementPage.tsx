import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, Plus, Search, Trash2, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { PERMISSIONS } from '@/lib/permissions/rbac';
import { Button } from '@/components/ui/Button';
import { DataTable, SurfaceCard } from '@/components/shared/DataSurface';
import { ErrorState, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { Drawer, Modal } from '@/components/shared/Overlay';
import { SelectField, TextareaField, TextField, validateFields } from '@/components/shared/FormControls';
import { formatMoney, resolvePublicImageUrl } from '@/features/customer/customerApi';
import { menuApi, type MenuItemSummary } from './menuApi';
import { CategoryManagerPanel } from './CategoryManagerPanel';
import { ItemDetailEditorDrawer } from './ItemDetailEditorDrawer';
import { cn } from '@/design-system/cn';

export const MenuManagementPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();

  const canManage = hasPermission(PERMISSIONS.MENU_MANAGE);

  const [section, setSection] = useState<'items' | 'categories'>('items');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [deletingItem, setDeletingItem] = useState<MenuItemSummary | null>(null);

  // Create Dish Form State
  const [newName, setNewName] = useState('');
  const [newCatId, setNewCatId] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newDietary, setNewDietary] = useState('VEG');
  const [newDesc, setNewDesc] = useState('');
  const [createErrors, setCreateErrors] = useState<{ name?: string; categoryId?: string; basePrice?: string }>({});

  const { data: categories = [], isLoading: catsLoading, error: catsError, refetch: refetchCats } = useQuery({
    queryKey: ['menu-categories'],
    queryFn: menuApi.listCategories,
  });

  const { data: itemPage, isLoading: itemsLoading, error: itemsError, refetch: refetchItems } = useQuery({
    queryKey: ['menu-items', categoryFilter, page],
    queryFn: () => menuApi.listItems(categoryFilter || undefined, page, 15),
  });

  const createItemMutation = useMutation({
    mutationFn: () =>
      menuApi.createItem({
        categoryId: newCatId || categories[0]?.id || '',
        name: newName.trim(),
        shortDescription: newDesc.trim() || undefined,
        basePrice: Number(newPrice),
        dietaryClassification: newDietary,
        isActive: true,
        isAvailable: true,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-items'] });
      setCreateOpen(false);
      setNewName('');
      setNewPrice('');
      setNewDesc('');
      notify({ title: 'Menu item created', tone: 'success' });
    },
    onError: (err) => notify({ title: 'Create failed', description: err instanceof Error ? err.message : undefined, tone: 'error' }),
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id: string) => menuApi.deleteItem(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-items'] });
      setDeletingItem(null);
      notify({ title: 'Menu item deleted', tone: 'info' });
    },
  });

  const filteredItems = useMemo(() => {
    const rows = itemPage?.content ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (i) => i.name.toLowerCase().includes(q) || (i.shortDescription || '').toLowerCase().includes(q)
    );
  }, [itemPage, search]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedCat = newCatId || categories[0]?.id || '';
    const errs = validateFields(
      { name: newName.trim(), categoryId: resolvedCat, basePrice: newPrice },
      {
        name: (v) => (v.length < 2 ? 'Dish name must be at least 2 characters.' : null),
        categoryId: (v) => (!v ? 'Please create or select a category first.' : null),
        basePrice: (v) => (v === '' || Number(v) < 0 ? 'Enter a valid non-negative price.' : null),
      }
    );
    setCreateErrors(errs);
    if (Object.keys(errs).length > 0) return;
    createItemMutation.mutate();
  };

  if (catsLoading || itemsLoading) return <PageSkeleton rows={4} />;
  if (catsError || itemsError) {
    return (
      <ErrorState
        title="Unable to load menu catalog"
        message={(catsError || itemsError) instanceof Error ? ((catsError || itemsError) as Error).message : 'Network error'}
        onRetry={() => {
          refetchCats();
          refetchItems();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="df-type-label text-[var(--df-accent)]">Catalog Administration</span>
          <h1 className="df-type-section text-[var(--df-ink-primary)] mt-1">Menu & Categories</h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[var(--df-radius-pill)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-0.5">
            <button
              type="button"
              onClick={() => setSection('items')}
              aria-pressed={section === 'items'}
              className={cn(
                'px-3.5 py-1.5 rounded-[var(--df-radius-pill)] text-xs font-semibold cursor-pointer',
                section === 'items' ? 'bg-[var(--df-bg-near-black)] text-white' : 'text-[var(--df-ink-secondary)]'
              )}
            >
              Food Items ({itemPage?.totalElements ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setSection('categories')}
              aria-pressed={section === 'categories'}
              className={cn(
                'px-3.5 py-1.5 rounded-[var(--df-radius-pill)] text-xs font-semibold cursor-pointer',
                section === 'categories' ? 'bg-[var(--df-bg-near-black)] text-white' : 'text-[var(--df-ink-secondary)]'
              )}
            >
              Categories ({categories.length})
            </button>
          </div>

          {section === 'items' && canManage && (
            <Button variant="accent" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> New Dish
            </Button>
          )}
        </div>
      </div>

      {section === 'categories' ? (
        <CategoryManagerPanel categories={categories} canManage={canManage} />
      ) : (
        <SurfaceCard title="Menu Items" subtitle="Manage base pricing, dietary tags, variants, add-ons, photos, and branch overrides">
          {/* Search & Category Filter */}
          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[var(--df-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search menu items…"
                aria-label="Search menu items"
                className="w-full h-10 pl-10 pr-4 rounded-[var(--df-radius-sm)] bg-[var(--df-bg-ivory)] border border-[var(--df-border-strong)] text-sm"
              />
            </div>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(0);
              }}
              className="h-10 px-3 rounded-[var(--df-radius-sm)] bg-[var(--df-bg-ivory)] border border-[var(--df-border-strong)] text-sm"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <DataTable
            rows={filteredItems}
            rowKey={(i) => i.id}
            emptyMessage="No menu items found."
            columns={[
              {
                key: 'dish',
                header: 'Dish',
                render: (i) => {
                  const thumb = resolvePublicImageUrl(i.primaryImageUrl);
                  return (
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-[var(--df-radius-sm)] bg-[var(--df-bg-cream)] border border-[var(--df-border-subtle)] overflow-hidden flex items-center justify-center shrink-0">
                        {thumb ? (
                          <img src={thumb} alt={i.name} className="h-full w-full object-cover" />
                        ) : (
                          <UtensilsCrossed className="h-4 w-4 text-[var(--df-ink-muted)]" />
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-[var(--df-ink-primary)]">{i.name}</p>
                        <p className="text-xs text-[var(--df-ink-muted)]">{i.categoryName || 'Uncategorized'}</p>
                      </div>
                    </div>
                  );
                },
              },
              {
                key: 'diet',
                header: 'Dietary',
                render: (i) => <StatusBadge tone={i.dietaryClassification === 'VEG' ? 'success' : 'neutral'}>{i.dietaryClassification}</StatusBadge>,
              },
              {
                key: 'price',
                header: 'Base Price',
                align: 'right',
                render: (i) => formatMoney(i.basePrice),
              },
              {
                key: 'avail',
                header: 'Status',
                render: (i) => (
                  <StatusBadge tone={i.isAvailable && i.isActive ? 'success' : 'danger'}>
                    {!i.isActive ? 'Inactive' : i.isAvailable ? 'Available' : 'Sold Out'}
                  </StatusBadge>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                align: 'right',
                render: (i) => (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Configure ${i.name}`}
                      onClick={() => setEditingItemId(i.id)}
                      className="h-8 px-2.5 rounded border border-[var(--df-border-subtle)] text-xs font-medium inline-flex items-center gap-1 hover:border-[var(--df-ink-primary)] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> {canManage ? 'Edit' : 'View'}
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        aria-label={`Delete ${i.name}`}
                        onClick={() => setDeletingItem(i)}
                        className="h-8 w-8 rounded border border-red-200 text-red-700 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
          />

          {/* Server Pagination */}
          {itemPage && itemPage.totalPages > 1 && (
            <div className="mt-4 pt-4 border-t border-[var(--df-border-subtle)] flex items-center justify-between text-xs text-[var(--df-ink-muted)]">
              <span>
                Page {itemPage.number + 1} of {itemPage.totalPages} ({itemPage.totalElements} items)
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= itemPage.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </SurfaceCard>
      )}

      {/* Create Dish Drawer */}
      <Drawer open={createOpen} onClose={() => setCreateOpen(false)} title="Create Menu Item">
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <TextField label="Dish Name" value={newName} onChange={(e) => setNewName(e.target.value)} error={createErrors.name} />
          <SelectField
            label="Category"
            value={newCatId || categories[0]?.id || ''}
            onChange={(e) => setNewCatId(e.target.value)}
            error={createErrors.categoryId}
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
          <TextField
            label="Base Price"
            type="number"
            min={0}
            step="0.01"
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
            error={createErrors.basePrice}
          />
          <SelectField
            label="Dietary Classification"
            value={newDietary}
            onChange={(e) => setNewDietary(e.target.value)}
            options={[
              { value: 'VEG', label: 'Vegetarian (VEG)' },
              { value: 'NON_VEG', label: 'Non-Vegetarian (NON_VEG)' },
              { value: 'VEGAN', label: 'Vegan (VEGAN)' },
              { value: 'EGG', label: 'Contains Egg (EGG)' },
            ]}
          />
          <TextareaField label="Short Description" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
          <Button type="submit" variant="accent" size="md" disabled={createItemMutation.isPending} className="w-full">
            {createItemMutation.isPending ? 'Creating…' : 'Create Dish'}
          </Button>
        </form>
      </Drawer>

      {/* Rich Dish Detail Editor Drawer (Variants, Option Groups, Images, Branch Pricing) */}
      <ItemDetailEditorDrawer
        itemId={editingItemId}
        categories={categories}
        canManage={canManage}
        onClose={() => setEditingItemId(null)}
      />

      {/* Delete Dish Confirmation */}
      <Modal
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        title="Delete Menu Item"
        description={`Are you sure you want to delete "${deletingItem?.name}"?`}
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setDeletingItem(null)}>
            Cancel
          </Button>
          <Button
            variant="accent"
            size="sm"
            disabled={deleteItemMutation.isPending}
            onClick={() => deletingItem && deleteItemMutation.mutate(deletingItem.id)}
          >
            {deleteItemMutation.isPending ? 'Deleting…' : 'Confirm Delete'}
          </Button>
        </div>
      </Modal>
    </div>
  );
};
