import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Upload } from 'lucide-react';
import { Drawer } from '@/components/shared/Overlay';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner, StatusBadge } from '@/components/shared/FeedbackStates';
import { SelectField, TextareaField, TextField } from '@/components/shared/FormControls';
import { useTenantBranch } from '@/app/providers/TenantBranchProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { formatMoney, resolvePublicImageUrl } from '@/features/customer/customerApi';
import { menuApi, type CategoryRecord } from './menuApi';
import { cn } from '@/design-system/cn';

type EditorTab = 'details' | 'variants' | 'options' | 'branch-media';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const ItemDetailEditorDrawer: React.FC<{
  itemId: string | null;
  categories: CategoryRecord[];
  canManage: boolean;
  onClose: () => void;
}> = ({ itemId, categories, canManage, onClose }) => {
  const qc = useQueryClient();
  const { notify } = useToast();
  const { branchId } = useTenantBranch();

  const [tab, setTab] = useState<EditorTab>('details');

  const { data: item, isLoading } = useQuery({
    queryKey: ['menu-item-detail', itemId],
    queryFn: () => menuApi.getItem(itemId!),
    enabled: Boolean(itemId),
  });

  // Details form
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [basePrice, setBasePrice] = useState('0');
  const [dietary, setDietary] = useState('VEG');
  const [shortDesc, setShortDesc] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [isActive, setIsActive] = useState(true);

  // Variant form
  const [varName, setVarName] = useState('');
  const [varPrice, setVarPrice] = useState('');

  // Option group form
  const [grpName, setGrpName] = useState('');
  const [grpMin, setGrpMin] = useState('0');
  const [grpMax, setGrpMax] = useState('1');
  const [grpRequired, setGrpRequired] = useState(false);
  const [optNameByGroup, setOptNameByGroup] = useState<Record<string, string>>({});
  const [optPriceByGroup, setOptPriceByGroup] = useState<Record<string, string>>({});

  // Branch override & image
  const [branchPrice, setBranchPrice] = useState('');
  const [branchAvailable, setBranchAvailable] = useState(true);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setName(item.name);
    setCategoryId(item.categoryId);
    setBasePrice(String(item.basePrice));
    setDietary(item.dietaryClassification || 'VEG');
    setShortDesc(item.shortDescription || '');
    setIsAvailable(item.isAvailable);
    setIsActive(item.isActive);
  }, [item]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['menu-item-detail', itemId] });
    qc.invalidateQueries({ queryKey: ['menu-items'] });
  };

  const updateDetailsMutation = useMutation({
    mutationFn: () =>
      menuApi.updateItem(itemId!, {
        categoryId,
        name: name.trim(),
        shortDescription: shortDesc.trim() || undefined,
        basePrice: Number(basePrice),
        dietaryClassification: dietary,
        isActive,
        isAvailable,
      }),
    onSuccess: () => {
      invalidate();
      notify({ title: 'Dish updated', tone: 'success' });
    },
    onError: (err) => notify({ title: 'Update failed', description: err instanceof Error ? err.message : undefined, tone: 'error' }),
  });

  const addVariantMutation = useMutation({
    mutationFn: () =>
      menuApi.addVariant(itemId!, {
        name: varName.trim(),
        price: Number(varPrice),
        isActive: true,
        isAvailable: true,
      }),
    onSuccess: () => {
      setVarName('');
      setVarPrice('');
      invalidate();
      notify({ title: 'Variant added', tone: 'success' });
    },
  });

  const deleteVariantMutation = useMutation({
    mutationFn: (variantId: string) => menuApi.deleteVariant(itemId!, variantId),
    onSuccess: () => {
      invalidate();
      notify({ title: 'Variant removed', tone: 'info' });
    },
  });

  const createGroupMutation = useMutation({
    mutationFn: async () => {
      const created = await menuApi.createOptionGroup({
        name: grpName.trim(),
        minSelections: Number(grpMin),
        maxSelections: Math.max(1, Number(grpMax)),
        isRequired: grpRequired,
        isActive: true,
      });
      await menuApi.linkOptionGroupToItem(itemId!, created.id);
      return created;
    },
    onSuccess: () => {
      setGrpName('');
      invalidate();
      notify({ title: 'Option group added & linked', tone: 'success' });
    },
  });

  const addOptionMutation = useMutation({
    mutationFn: (groupId: string) =>
      menuApi.addOptionToGroup(groupId, {
        name: (optNameByGroup[groupId] || '').trim(),
        additionalPrice: Number(optPriceByGroup[groupId] || 0),
        isActive: true,
        isAvailable: true,
      }),
    onSuccess: (_, groupId) => {
      setOptNameByGroup((p) => ({ ...p, [groupId]: '' }));
      setOptPriceByGroup((p) => ({ ...p, [groupId]: '' }));
      invalidate();
      notify({ title: 'Add-on option added', tone: 'success' });
    },
  });

  const branchOverrideMutation = useMutation({
    mutationFn: () =>
      menuApi.setBranchOverride(itemId!, branchId!, {
        priceOverride: branchPrice.trim() ? Number(branchPrice) : null,
        isAvailable: branchAvailable,
        isVisible: true,
      }),
    onSuccess: () => {
      notify({ title: 'Branch override saved', tone: 'success' });
    },
    onError: (err) => notify({ title: 'Override failed', description: err instanceof Error ? err.message : undefined, tone: 'error' }),
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => menuApi.uploadItemImage(itemId!, file, true),
    onSuccess: () => {
      setUploadError(null);
      invalidate();
      notify({ title: 'Dish image uploaded', tone: 'success' });
    },
    onError: (err) => setUploadError(err instanceof Error ? err.message : 'Upload failed'),
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setUploadError('Only JPEG, PNG, or WebP images are supported.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('Image exceeds the 5 MB maximum upload size.');
      return;
    }
    setUploadError(null);
    uploadMutation.mutate(file);
  };

  return (
    <Drawer
      open={Boolean(itemId)}
      onClose={onClose}
      title={item?.name || 'Dish Configuration'}
      description="Configure details, variants, add-ons, imagery, and branch pricing"
      className="max-w-xl"
    >
      {isLoading || !item ? (
        <LoadingSpinner label="Loading dish details…" />
      ) : (
        <div className="space-y-5">
          {/* Sub-navigation Tabs */}
          <div role="tablist" className="flex flex-wrap gap-1.5 border-b border-[var(--df-border-subtle)] pb-3">
            {(
              [
                ['details', 'Details'],
                ['variants', `Variants (${item.variants.length})`],
                ['options', `Add-ons (${item.optionGroups.length})`],
                ['branch-media', 'Images & Branch'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  'px-3 py-1.5 rounded-[var(--df-radius-pill)] text-xs font-semibold cursor-pointer',
                  tab === id
                    ? 'bg-[var(--df-bg-near-black)] text-white'
                    : 'bg-[var(--df-bg-ivory)] text-[var(--df-ink-secondary)]'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'details' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateDetailsMutation.mutate();
              }}
              className="space-y-4"
            >
              <TextField label="Dish Name" value={name} onChange={(e) => setName(e.target.value)} disabled={!canManage} />
              <div className="grid grid-cols-2 gap-3">
                <SelectField
                  label="Category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  disabled={!canManage}
                  options={categories.map((c) => ({ value: c.id, label: c.name }))}
                />
                <TextField
                  label="Base Price"
                  type="number"
                  min={0}
                  step="0.01"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  disabled={!canManage}
                />
              </div>
              <SelectField
                label="Dietary Classification"
                value={dietary}
                onChange={(e) => setDietary(e.target.value)}
                disabled={!canManage}
                options={[
                  { value: 'VEG', label: 'Vegetarian (VEG)' },
                  { value: 'NON_VEG', label: 'Non-Vegetarian (NON_VEG)' },
                  { value: 'VEGAN', label: 'Vegan (VEGAN)' },
                  { value: 'EGG', label: 'Contains Egg (EGG)' },
                ]}
              />
              <TextareaField
                label="Short Description"
                value={shortDesc}
                onChange={(e) => setShortDesc(e.target.value)}
                disabled={!canManage}
              />
              <div className="flex items-center gap-6 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                    disabled={!canManage}
                  />
                  <span>Available to order</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    disabled={!canManage}
                  />
                  <span>Active on menu</span>
                </label>
              </div>
              {canManage && (
                <Button type="submit" variant="accent" size="md" disabled={updateDetailsMutation.isPending}>
                  {updateDetailsMutation.isPending ? 'Saving…' : 'Save Dish Details'}
                </Button>
              )}
            </form>
          )}

          {tab === 'variants' && (
            <div className="space-y-4">
              {item.variants.length === 0 ? (
                <p className="text-xs text-[var(--df-ink-muted)]">No variants configured. Base price applies.</p>
              ) : (
                <ul className="divide-y divide-[var(--df-border-subtle)] border-y border-[var(--df-border-subtle)]">
                  {item.variants.map((v) => (
                    <li key={v.id} className="py-3 flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium">{v.name}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold">{formatMoney(v.price)}</span>
                        {canManage && (
                          <button
                            type="button"
                            aria-label={`Delete variant ${v.name}`}
                            onClick={() => deleteVariantMutation.mutate(v.id)}
                            className="text-red-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {canManage && (
                <div className="grid grid-cols-12 gap-2 items-end pt-2">
                  <div className="col-span-6">
                    <TextField label="Variant Name" placeholder="e.g. Half / Full" value={varName} onChange={(e) => setVarName(e.target.value)} />
                  </div>
                  <div className="col-span-3">
                    <TextField label="Price" type="number" min={0} value={varPrice} onChange={(e) => setVarPrice(e.target.value)} />
                  </div>
                  <div className="col-span-3">
                    <Button
                      variant="charcoal"
                      size="md"
                      className="w-full"
                      disabled={!varName.trim() || !varPrice || addVariantMutation.isPending}
                      onClick={() => addVariantMutation.mutate()}
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'options' && (
            <div className="space-y-5">
              {item.optionGroups.map((g) => (
                <div key={g.id} className="rounded-[var(--df-radius-md)] border border-[var(--df-border-subtle)] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">{g.name}</p>
                    <StatusBadge tone={g.isRequired ? 'accent' : 'neutral'}>
                      {g.isRequired ? 'Required' : 'Optional'} · {g.minSelections}–{g.maxSelections}
                    </StatusBadge>
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {g.options.map((o) => (
                      <li key={o.id} className="flex justify-between">
                        <span>{o.name}</span>
                        <span className="font-mono">+{formatMoney(o.additionalPrice)}</span>
                      </li>
                    ))}
                  </ul>
                  {canManage && (
                    <div className="grid grid-cols-12 gap-2 pt-2 border-t border-[var(--df-border-subtle)]">
                      <input
                        placeholder="Option name"
                        value={optNameByGroup[g.id] || ''}
                        onChange={(e) => setOptNameByGroup((p) => ({ ...p, [g.id]: e.target.value }))}
                        className="col-span-6 h-9 px-3 rounded border border-[var(--df-border-strong)] text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="+Price"
                        value={optPriceByGroup[g.id] || ''}
                        onChange={(e) => setOptPriceByGroup((p) => ({ ...p, [g.id]: e.target.value }))}
                        className="col-span-3 h-9 px-2 rounded border border-[var(--df-border-strong)] text-xs"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        className="col-span-3"
                        disabled={!(optNameByGroup[g.id] || '').trim()}
                        onClick={() => addOptionMutation.mutate(g.id)}
                      >
                        Add
                      </Button>
                    </div>
                  )}
                </div>
              ))}

              {canManage && (
                <div className="rounded-[var(--df-radius-md)] bg-[var(--df-bg-ivory)] border border-[var(--df-border-subtle)] p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--df-ink-muted)]">
                    Create & Link Option Group
                  </p>
                  <TextField label="Group Name" placeholder="e.g. Extra Toppings" value={grpName} onChange={(e) => setGrpName(e.target.value)} />
                  <div className="grid grid-cols-2 gap-3">
                    <TextField label="Min Selections" type="number" min={0} value={grpMin} onChange={(e) => setGrpMin(e.target.value)} />
                    <TextField label="Max Selections" type="number" min={1} value={grpMax} onChange={(e) => setGrpMax(e.target.value)} />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input type="checkbox" checked={grpRequired} onChange={(e) => setGrpRequired(e.target.checked)} />
                    <span>Selection required</span>
                  </label>
                  <div>
                    <Button
                      variant="charcoal"
                      size="sm"
                      disabled={grpName.trim().length < 2 || createGroupMutation.isPending}
                      onClick={() => createGroupMutation.mutate()}
                    >
                      Create & Link Group
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'branch-media' && (
            <div className="space-y-6">
              {/* Image Management */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--df-ink-muted)]">
                  Dish Photography (JPEG, PNG, WebP · Max 5 MB)
                </p>
                {item.images.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {item.images.map((img) => {
                      const src = resolvePublicImageUrl(img.imageUrl);
                      return (
                        <div key={img.id} className="relative aspect-square rounded-[var(--df-radius-sm)] overflow-hidden border border-[var(--df-border-subtle)] bg-[var(--df-bg-cream)]">
                          {src && <img src={src} alt={item.name} className="h-full w-full object-cover" />}
                          {img.isPrimary && (
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px]">
                              Primary
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {uploadError && <p role="alert" className="text-xs text-red-700">{uploadError}</p>}
                {canManage && (
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--df-radius-pill)] border border-[var(--df-border-strong)] text-xs font-semibold cursor-pointer hover:bg-[var(--df-bg-ivory)]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadMutation.isPending ? 'Uploading…' : 'Upload Dish Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileSelect}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              {/* Branch Pricing & Availability Override */}
              <div className="pt-5 border-t border-[var(--df-border-subtle)] space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--df-ink-muted)]">
                    Branch Pricing & Availability Override
                  </p>
                  <span className="font-mono text-xs text-[var(--df-ink-secondary)]">
                    Base: {formatMoney(item.basePrice)}
                  </span>
                </div>
                {!branchId ? (
                  <p className="text-xs text-[var(--df-ink-muted)]">
                    Select an authorized branch from the dashboard to configure branch-specific price overrides.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <TextField
                      label="Branch Override Price (leave blank to use base price)"
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder={String(item.basePrice)}
                      value={branchPrice}
                      onChange={(e) => setBranchPrice(e.target.value)}
                      disabled={!canManage}
                    />
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={branchAvailable}
                        onChange={(e) => setBranchAvailable(e.target.checked)}
                        disabled={!canManage}
                      />
                      <span>Available in this branch</span>
                    </label>
                    {canManage && (
                      <div>
                        <Button
                          variant="accent"
                          size="sm"
                          disabled={branchOverrideMutation.isPending}
                          onClick={() => branchOverrideMutation.mutate()}
                        >
                          {branchOverrideMutation.isPending ? 'Saving…' : 'Save Branch Override'}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
};
