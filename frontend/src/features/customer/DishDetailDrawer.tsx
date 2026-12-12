import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Minus, Plus, UtensilsCrossed } from 'lucide-react';
import { Drawer } from '@/components/shared/Overlay';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/shared/FeedbackStates';
import { TextareaField } from '@/components/shared/FormControls';
import {
  formatMoney,
  resolvePublicImageUrl,
  type CustomerMenuItem,
} from './customerApi';
import { cn } from '@/design-system/cn';

export interface DishDetailDrawerProps {
  item: CustomerMenuItem | null;
  currencyCode: string;
  submitting: boolean;
  onClose: () => void;
  onAddToCart: (selection: {
    menuItemId: string;
    variantId: string | null;
    optionIds: string[];
    quantity: number;
    specialInstructions: string;
  }) => void;
}

export const DishDetailDrawer: React.FC<DishDetailDrawerProps> = ({
  item,
  currencyCode,
  submitting,
  onClose,
  onAddToCart,
}) => {
  const variants = item?.variants ?? [];
  const optionGroups = item?.optionGroups ?? [];

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [selectedOptionsByGroup, setSelectedOptionsByGroup] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    const firstAvailableVariant = (item.variants ?? []).find((v) => v.isAvailable);
    setSelectedVariantId(firstAvailableVariant?.id ?? null);
    setSelectedOptionsByGroup({});
    setQuantity(1);
    setNotes('');
    setValidationError(null);
  }, [item]);

  const toggleOption = (groupId: string, optionId: string, maxSelections: number) => {
    setValidationError(null);
    setSelectedOptionsByGroup((prev) => {
      const current = prev[groupId] ?? [];
      if (current.includes(optionId)) {
        return { ...prev, [groupId]: current.filter((id) => id !== optionId) };
      }
      if (maxSelections === 1) {
        return { ...prev, [groupId]: [optionId] };
      }
      if (maxSelections > 0 && current.length >= maxSelections) {
        return prev;
      }
      return { ...prev, [groupId]: [...current, optionId] };
    });
  };

  const calculatedUnitPrice = useMemo(() => {
    if (!item) return 0;
    const selectedVariant = variants.find((v) => v.id === selectedVariantId);
    const base = selectedVariant ? Number(selectedVariant.price) : Number(item.effectivePrice);
    let extras = 0;
    for (const group of optionGroups) {
      const picked = selectedOptionsByGroup[group.id] ?? [];
      for (const opt of group.options) {
        if (picked.includes(opt.id)) extras += Number(opt.additionalPrice || 0);
      }
    }
    return base + extras;
  }, [item, variants, selectedVariantId, optionGroups, selectedOptionsByGroup]);

  const handleConfirm = () => {
    if (!item) return;
    if (variants.length > 0 && !selectedVariantId) {
      setValidationError('Please select a portion or variant.');
      return;
    }
    for (const group of optionGroups) {
      const count = (selectedOptionsByGroup[group.id] ?? []).length;
      const min = group.isRequired ? Math.max(1, group.minSelections) : group.minSelections;
      if (count < min) {
        setValidationError(`Please select at least ${min} option(s) for "${group.name}".`);
        return;
      }
    }

    const allOptionIds = Object.values(selectedOptionsByGroup).flat();
    onAddToCart({
      menuItemId: item.id,
      variantId: selectedVariantId,
      optionIds: allOptionIds,
      quantity,
      specialInstructions: notes.trim(),
    });
  };

  const imageUrl = resolvePublicImageUrl(item?.primaryImageUrl);

  return (
    <Drawer
      open={Boolean(item)}
      onClose={onClose}
      title={item?.name || 'Dish Details'}
      description={item?.shortDescription || undefined}
    >
      {item && (
        <div className="space-y-6">
          {/* Dish Photo */}
          <div className="aspect-[16/10] w-full overflow-hidden rounded-[var(--df-radius-md)] bg-[var(--df-bg-cream)] border border-[var(--df-border-subtle)] flex items-center justify-center">
            {imageUrl ? (
              <img src={imageUrl} alt={item.name} className="h-full w-full object-cover" />
            ) : (
              <UtensilsCrossed className="h-8 w-8 text-[var(--df-ink-muted)]" aria-hidden="true" />
            )}
          </div>

          {/* Badges & Description */}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={item.dietaryClassification === 'VEG' || item.dietaryClassification === 'VEGAN' ? 'success' : 'neutral'}>
                {item.dietaryClassification.replace(/_/g, ' ')}
              </StatusBadge>
              {item.preparationTimeMinutes && (
                <StatusBadge tone="neutral">
                  <Clock className="h-3 w-3" /> {item.preparationTimeMinutes} min
                </StatusBadge>
              )}
              {!item.isAvailable && <StatusBadge tone="danger">Unavailable</StatusBadge>}
            </div>

            {(item.detailedDescription || item.shortDescription) && (
              <p className="df-type-supporting text-[var(--df-ink-secondary)] mt-3">
                {item.detailedDescription || item.shortDescription}
              </p>
            )}
          </div>

          {/* Variants / Sizes */}
          {variants.length > 0 && (
            <fieldset className="space-y-2.5">
              <legend className="text-xs font-semibold uppercase tracking-wider text-[var(--df-ink-primary)]">
                Choose Size / Variant <span className="text-[var(--df-accent)]">· Required</span>
              </legend>
              <div className="space-y-2">
                {variants.map((v) => {
                  const selected = selectedVariantId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={!v.isAvailable}
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setValidationError(null);
                      }}
                      className={cn(
                        'w-full min-h-[44px] px-4 py-3 rounded-[var(--df-radius-sm)] border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-45',
                        selected
                          ? 'border-[var(--df-accent)] bg-[var(--df-accent-soft)]'
                          : 'border-[var(--df-border-subtle)] bg-[var(--df-bg-ivory)] hover:border-[var(--df-border-strong)]'
                      )}
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--df-ink-primary)]">{v.name}</p>
                        {v.description && (
                          <p className="text-xs text-[var(--df-ink-muted)]">{v.description}</p>
                        )}
                      </div>
                      <span className="font-mono text-sm font-semibold text-[var(--df-ink-primary)] shrink-0">
                        {formatMoney(v.price, currencyCode)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {/* Option Groups / Add-ons */}
          {optionGroups.map((group) => {
            const picked = selectedOptionsByGroup[group.id] ?? [];
            return (
              <fieldset key={group.id} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <legend className="text-xs font-semibold uppercase tracking-wider text-[var(--df-ink-primary)]">
                    {group.name}
                  </legend>
                  <span className="text-[11px] font-mono text-[var(--df-ink-muted)]">
                    {group.isRequired ? 'Required' : 'Optional'}
                    {group.maxSelections > 0 ? ` · Max ${group.maxSelections}` : ''}
                  </span>
                </div>
                <div className="space-y-2">
                  {group.options.map((opt) => {
                    const isPicked = picked.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!opt.isAvailable}
                        onClick={() => toggleOption(group.id, opt.id, group.maxSelections)}
                        aria-pressed={isPicked}
                        className={cn(
                          'w-full min-h-[44px] px-4 py-2.5 rounded-[var(--df-radius-sm)] border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-45',
                          isPicked
                            ? 'border-[var(--df-ink-primary)] bg-[var(--df-bg-cream)]'
                            : 'border-[var(--df-border-subtle)] bg-[var(--df-bg-surface)] hover:border-[var(--df-border-strong)]'
                        )}
                      >
                        <span className="text-sm text-[var(--df-ink-primary)] font-medium">
                          {opt.name}
                        </span>
                        <span className="font-mono text-xs text-[var(--df-ink-secondary)]">
                          {opt.additionalPrice > 0
                            ? `+${formatMoney(opt.additionalPrice, currencyCode)}`
                            : 'Included'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}

          {/* Special Notes */}
          <TextareaField
            id="dish-notes"
            label="Special Kitchen Instructions (Optional)"
            placeholder="e.g. Less spicy, no onions"
            maxLength={255}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          {validationError && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {validationError}
            </p>
          )}

          {/* Quantity & Add CTA */}
          <div className="pt-4 border-t border-[var(--df-border-subtle)] flex items-center gap-3">
            <div className="inline-flex items-center rounded-[var(--df-radius-pill)] border border-[var(--df-border-strong)] bg-[var(--df-bg-ivory)] h-11">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="h-11 w-10 flex items-center justify-center text-[var(--df-ink-primary)] cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center font-mono text-sm font-semibold">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                className="h-11 w-10 flex items-center justify-center text-[var(--df-ink-primary)] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <Button
              variant="accent"
              size="lg"
              disabled={!item.isAvailable || submitting}
              onClick={handleConfirm}
              className="flex-1"
            >
              {submitting
                ? 'Adding…'
                : `Add · ${formatMoney(calculatedUnitPrice * quantity, currencyCode)}`}
            </Button>
          </div>
        </div>
      )}
    </Drawer>
  );
};
