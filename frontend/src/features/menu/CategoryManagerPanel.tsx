import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Edit3, Plus, Power, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { DataTable, SurfaceCard } from '@/components/shared/DataSurface';
import { StatusBadge } from '@/components/shared/FeedbackStates';
import { Drawer, Modal } from '@/components/shared/Overlay';
import { TextareaField, TextField, validateFields } from '@/components/shared/FormControls';
import { useToast } from '@/app/providers/ToastProvider';
import { menuApi, type CategoryRecord } from './menuApi';

export const CategoryManagerPanel: React.FC<{
  categories: CategoryRecord[];
  canManage: boolean;
}> = ({ categories, canManage }) => {
  const qc = useQueryClient();
  const { notify } = useToast();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRecord | null>(null);
  const [deleting, setDeleting] = useState<CategoryRecord | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ name?: string }>({});

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setFieldErrors({});
    setDrawerOpen(true);
  };

  const openEdit = (cat: CategoryRecord) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description || '');
    setFieldErrors({});
    setDrawerOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      if (editing) {
        return menuApi.updateCategory(editing.id, {
          name: name.trim(),
          description: description.trim() || undefined,
          displayOrder: editing.displayOrder,
          isActive: editing.isActive,
        });
      }
      return menuApi.createCategory({
        name: name.trim(),
        description: description.trim() || undefined,
        displayOrder: categories.length + 1,
        isActive: true,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-categories'] });
      setDrawerOpen(false);
      notify({ title: editing ? 'Category updated' : 'Category created', tone: 'success' });
    },
    onError: (err) => {
      notify({ title: 'Save failed', description: err instanceof Error ? err.message : undefined, tone: 'error' });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      menuApi.updateCategoryStatus(id, isActive),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-categories'] });
      notify({ title: 'Category status updated', tone: 'success' });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: (ids: string[]) => menuApi.reorderCategories(ids),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-categories'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => menuApi.deleteCategory(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-categories'] });
      setDeleting(null);
      notify({ title: 'Category deleted', tone: 'info' });
    },
    onError: (err) => {
      notify({ title: 'Delete failed', description: err instanceof Error ? err.message : undefined, tone: 'error' });
    },
  });

  const move = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= categories.length) return;
    const ids = categories.map((c) => c.id);
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    reorderMutation.mutate(ids);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateFields(
      { name: name.trim() },
      { name: (v) => (v.length < 2 ? 'Category name must be at least 2 characters.' : null) }
    );
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;
    saveMutation.mutate();
  };

  return (
    <>
      <SurfaceCard
        title="Menu Categories"
        subtitle="Organize dishes into customer-facing menu sections"
        headerAction={
          canManage && (
            <Button variant="accent" size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> New Category
            </Button>
          )
        }
      >
        <DataTable
          rows={categories}
          rowKey={(c) => c.id}
          emptyMessage="No categories created yet."
          columns={[
            {
              key: 'name',
              header: 'Category',
              render: (c) => (
                <div>
                  <p className="font-semibold text-[var(--df-ink-primary)]">{c.name}</p>
                  {c.description && <p className="text-xs text-[var(--df-ink-muted)]">{c.description}</p>}
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (c) => (
                <StatusBadge tone={c.isActive ? 'success' : 'neutral'}>
                  {c.isActive ? 'Active' : 'Inactive'}
                </StatusBadge>
              ),
            },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              render: (c) => {
                if (!canManage) return <span className="text-xs text-[var(--df-ink-muted)]">View only</span>;
                const idx = categories.findIndex((x) => x.id === c.id);
                return (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Move ${c.name} up`}
                      disabled={idx === 0 || reorderMutation.isPending}
                      onClick={() => move(idx, -1)}
                      className="h-8 w-8 rounded border border-[var(--df-border-subtle)] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${c.name} down`}
                      disabled={idx === categories.length - 1 || reorderMutation.isPending}
                      onClick={() => move(idx, 1)}
                      className="h-8 w-8 rounded border border-[var(--df-border-subtle)] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Toggle ${c.name} status`}
                      onClick={() => statusMutation.mutate({ id: c.id, isActive: !c.isActive })}
                      className="h-8 w-8 rounded border border-[var(--df-border-subtle)] flex items-center justify-center cursor-pointer"
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${c.name}`}
                      onClick={() => openEdit(c)}
                      className="h-8 w-8 rounded border border-[var(--df-border-subtle)] flex items-center justify-center cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${c.name}`}
                      onClick={() => setDeleting(c)}
                      className="h-8 w-8 rounded border border-red-200 text-red-700 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              },
            },
          ]}
        />
      </SurfaceCard>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit Category' : 'New Menu Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <TextField
            id="cat-name"
            label="Category Name"
            placeholder="e.g. Signature Starters"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErrors.name}
          />
          <TextareaField
            id="cat-desc"
            label="Description (Optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Button type="submit" variant="accent" size="md" disabled={saveMutation.isPending} className="w-full">
            {saveMutation.isPending ? 'Saving…' : editing ? 'Save Changes' : 'Create Category'}
          </Button>
        </form>
      </Drawer>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Category"
        description={`Are you sure you want to delete "${deleting?.name}"?`}
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button
            variant="accent"
            size="sm"
            disabled={deleteMutation.isPending}
            onClick={() => deleting && deleteMutation.mutate(deleting.id)}
          >
            {deleteMutation.isPending ? 'Deleting…' : 'Confirm Delete'}
          </Button>
        </div>
      </Modal>
    </>
  );
};
