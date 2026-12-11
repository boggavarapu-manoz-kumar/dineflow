import React from 'react';
import { QrCode, Check, Flame, BellRing, UtensilsCrossed, Clock } from 'lucide-react';
import { cn } from '@/design-system/cn';

const PreviewBadge: React.FC<{ label?: string; dark?: boolean }> = ({
  label = 'Product Preview',
  dark = false,
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] border',
      dark
        ? 'bg-white/8 border-white/15 text-white/80'
        : 'bg-[var(--df-bg-ivory)] border-[var(--df-border-subtle)] text-[var(--df-ink-muted)]'
    )}
  >
    <span className="h-1.5 w-1.5 rounded-full bg-[var(--df-accent)]" aria-hidden="true" />
    {label}
  </span>
);

/**
 * Interactive 4-Step Visual Preview for "How DineFlow Works"
 * Cleanly labeled as an illustrative Product Preview.
 */
export const WorkflowStepPreview: React.FC<{ stepId: 'scan' | 'menu' | 'order' | 'team' }> = ({
  stepId,
}) => (
  <div className="rounded-[var(--df-radius-xl)] bg-[var(--df-bg-cream)] border border-[var(--df-border-subtle)] p-6 sm:p-10 flex flex-col items-center justify-center min-h-[420px]">
    <div className="w-full flex items-center justify-between mb-6">
      <PreviewBadge label="Product Preview" />
      <span className="font-mono text-[11px] text-[var(--df-ink-muted)]">
        {stepId === 'scan' && 'Step 01 · Table QR'}
        {stepId === 'menu' && 'Step 02 · Digital Menu'}
        {stepId === 'order' && 'Step 03 · Cart & Order'}
        {stepId === 'team' && 'Step 04 · Live Kitchen & Floor'}
      </span>
    </div>

    {/* Compact Mobile Frame */}
    <div className="w-full max-w-[300px] rounded-[28px] bg-[var(--df-bg-surface)] border border-[var(--df-border-strong)] shadow-[var(--df-shadow-md)] overflow-hidden">
      {/* Phone Top Accent Bar (inspired by warm coral-orange food ordering flow) */}
      <div className="bg-[var(--df-accent)] text-white px-5 pt-4 pb-4">
        <div className="flex items-center justify-between text-[10px] font-mono opacity-85 mb-2">
          <span>DINEFLOW</span>
          <span>TABLE 03</span>
        </div>
        <p className="text-sm font-semibold">
          {stepId === 'scan' && 'Welcome to Table 03'}
          {stepId === 'menu' && 'Explore Digital Menu'}
          {stepId === 'order' && 'Review & Place Order'}
          {stepId === 'team' && 'Order In Preparation'}
        </p>
      </div>

      <div className="p-4 space-y-3">
        {stepId === 'scan' && (
          <>
            <div className="rounded-xl bg-[var(--df-bg-near-black)] p-5 flex flex-col items-center justify-center text-white">
              <div className="p-3 rounded-lg bg-white text-[#100F0E]">
                <QrCode className="h-12 w-12" />
              </div>
              <span className="mt-2.5 text-[11px] font-mono text-white/75">Signed Table QR Verified</span>
            </div>
            <div className="space-y-2 pt-1">
              <div className="h-9 rounded-lg bg-[var(--df-bg-ivory)] border border-[var(--df-border-subtle)] px-3 flex items-center text-xs text-[var(--df-ink-secondary)]">
                Guest Name
              </div>
              <div className="h-9 rounded-lg bg-[var(--df-bg-ivory)] border border-[var(--df-border-subtle)] px-3 flex items-center text-xs text-[var(--df-ink-secondary)]">
                Mobile Number
              </div>
              <div className="h-9 rounded-full bg-[var(--df-bg-near-black)] text-white text-xs font-semibold flex items-center justify-center">
                Continue to Menu
              </div>
            </div>
          </>
        )}

        {stepId === 'menu' && (
          <>
            <div className="flex gap-1.5 overflow-hidden">
              {['Starters', 'Mains', 'Breads', 'Drinks'].map((c, idx) => (
                <span
                  key={c}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-medium',
                    idx === 0
                      ? 'bg-[var(--df-accent)] text-white'
                      : 'bg-[var(--df-bg-ivory)] text-[var(--df-ink-secondary)]'
                  )}
                >
                  {c}
                </span>
              ))}
            </div>
            {[
              { name: 'Smoked Paneer Tikka', meta: 'Veg · Half / Full', price: '₹340' },
              { name: 'Wood-Fired Garlic Naan', meta: 'Veg · Freshly Baked', price: '₹110' },
              { name: 'Spiced Herb Noodles', meta: 'Spicy · Customizable', price: '₹290' },
            ].map((dish) => (
              <div
                key={dish.name}
                className="p-2.5 rounded-xl bg-[var(--df-bg-ivory)] border border-[var(--df-border-subtle)] flex items-center justify-between gap-2"
              >
                <div>
                  <p className="text-xs font-semibold text-[var(--df-ink-primary)]">{dish.name}</p>
                  <p className="text-[10px] text-[var(--df-ink-muted)] mt-0.5">{dish.meta}</p>
                </div>
                <span className="text-xs font-semibold font-mono text-[var(--df-ink-primary)]">{dish.price}</span>
              </div>
            ))}
          </>
        )}

        {stepId === 'order' && (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs py-1.5 border-b border-[var(--df-border-subtle)]">
                <span className="font-medium text-[var(--df-ink-primary)]">1× Smoked Paneer Tikka</span>
                <span className="font-mono text-[var(--df-ink-primary)]">₹340</span>
              </div>
              <div className="flex items-center justify-between text-xs py-1.5 border-b border-[var(--df-border-subtle)]">
                <span className="font-medium text-[var(--df-ink-primary)]">2× Wood-Fired Garlic Naan</span>
                <span className="font-mono text-[var(--df-ink-primary)]">₹220</span>
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--df-bg-ivory)] text-[11px] text-[var(--df-ink-secondary)]">
              Note: Less spicy, serve starters first
            </div>
            <div className="pt-1 flex items-center justify-between text-xs font-semibold">
              <span>Order Summary</span>
              <span className="font-mono">₹560 + Tax</span>
            </div>
            <div className="h-9 rounded-full bg-[var(--df-accent)] text-white text-xs font-semibold flex items-center justify-center">
              Place Order
            </div>
          </>
        )}

        {stepId === 'team' && (
          <>
            <div className="p-3 rounded-xl bg-[var(--df-bg-near-black)] text-white space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono text-[var(--df-accent)]">KDS TICKET · T-03</span>
                <span className="text-[10px] font-mono text-white/60 inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Live
                </span>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-2 text-white/90">
                  <Check className="h-3.5 w-3.5 text-emerald-400" /> Order Accepted by Floor
                </div>
                <div className="flex items-center gap-2 text-white font-semibold">
                  <Flame className="h-3.5 w-3.5 text-[var(--df-accent)]" /> Kitchen Preparing
                </div>
                <div className="flex items-center gap-2 text-white/50">
                  <BellRing className="h-3.5 w-3.5" /> Ready for Table Service
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[var(--df-ink-muted)] text-center">
              Waiter, kitchen, and guest stay synced automatically.
            </p>
          </>
        )}
      </div>
    </div>
  </div>
);

/**
 * Large Showcase Composition for "Product Showcase" Section
 */
export const ProductShowcaseStage: React.FC<{ viewId: 'guest' | 'orders' | 'kitchen' | 'staff' }> = ({
  viewId,
}) => {
  if (viewId === 'guest') {
    return (
      <div className="rounded-[var(--df-radius-xl)] bg-[#FCECE6] border border-[var(--df-accent-border)] p-6 sm:p-10">
        <div className="flex items-center justify-between mb-6">
          <PreviewBadge label="Product Preview · Guest Flow" />
          <span className="font-mono text-[11px] text-[var(--df-ink-secondary)]">3-Screen Guest Journey</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              step: '01',
              heading: 'Scan Table QR',
              body: 'Table context opens immediately with simple name & mobile guest entry.',
              accent: 'Table 03 Verified',
            },
            {
              step: '02',
              heading: 'Browse & Customize',
              body: 'Filter by category or dietary preference, pick portion sizes and add-ons.',
              accent: 'Live Branch Menu',
            },
            {
              step: '03',
              heading: 'Review & Submit',
              body: 'Transparent subtotal, tax, and service breakdown before sending to kitchen.',
              accent: 'Direct to Kitchen',
            },
          ].map((card) => (
            <div
              key={card.step}
              className="rounded-[22px] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] overflow-hidden shadow-[var(--df-shadow-sm)] flex flex-col justify-between"
            >
              <div className="bg-[var(--df-accent)] text-white px-4 py-3.5">
                <span className="font-mono text-[10px] opacity-85">STEP {card.step}</span>
                <p className="text-sm font-semibold mt-0.5">{card.heading}</p>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <p className="text-xs text-[var(--df-ink-secondary)] leading-relaxed">{card.body}</p>
                <div className="pt-3 border-t border-[var(--df-border-subtle)] flex items-center justify-between text-[11px] font-mono text-[var(--df-ink-primary)]">
                  <span>{card.accent}</span>
                  <UtensilsCrossed className="h-3.5 w-3.5 text-[var(--df-accent)]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (viewId === 'kitchen') {
    return (
      <div className="rounded-[var(--df-radius-xl)] bg-[var(--df-bg-near-black)] text-[var(--df-ink-on-dark)] border border-white/10 p-6 sm:p-10">
        <div className="flex items-center justify-between mb-6">
          <PreviewBadge label="Product Preview · Kitchen Display" dark />
          <span className="font-mono text-[11px] text-white/60">Dark-Mode KDS Rail</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { table: 'Table 03', status: 'PREPARING', items: ['1× Smoked Paneer Tikka', '2× Garlic Naan'], action: 'Mark Ready' },
            { table: 'Table 08', status: 'ACCEPTED', items: ['2× Herb Chili Noodles', '1× Fresh Lime Soda'], action: 'Start Preparing' },
          ].map((ticket) => (
            <div
              key={ticket.table}
              className="rounded-[18px] bg-[#1B1917] border border-white/12 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full bg-[var(--df-accent)] text-white text-xs font-semibold">
                    {ticket.table}
                  </span>
                  <span className="font-mono text-[11px] text-white/65">{ticket.status}</span>
                </div>
                <ul className="mt-4 space-y-2 text-sm text-white/90">
                  {ticket.items.map((it) => (
                    <li key={it} className="pb-2 border-b border-white/8 last:border-0 last:pb-0">
                      {it}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="h-9 rounded-full bg-white/10 text-white text-xs font-semibold flex items-center justify-center">
                {ticket.action}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[var(--df-radius-xl)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-6 sm:p-10 shadow-[var(--df-shadow-sm)]">
      <div className="flex items-center justify-between mb-6">
        <PreviewBadge
          label={viewId === 'orders' ? 'Product Preview · Order Ledger' : 'Product Preview · Waiter Floor'}
        />
        <span className="font-mono text-[11px] text-[var(--df-ink-muted)]">Real-Time Branch Feed</span>
      </div>
      <div className="divide-y divide-[var(--df-border-subtle)] border-y border-[var(--df-border-subtle)]">
        {[
          { table: 'Table 03', items: '3 items · Less spicy note', stage: 'READY TO SERVE', highlight: true },
          { table: 'Table 07', items: '2 items · Beverages + Starters', stage: 'PREPARING', highlight: false },
          { table: 'Table 11', items: '4 items · New QR Order', stage: 'PLACED', highlight: false },
        ].map((row) => (
          <div key={row.table} className="py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[var(--df-ink-primary)]">{row.table}</p>
              <p className="text-xs text-[var(--df-ink-secondary)] mt-0.5">{row.items}</p>
            </div>
            <span
              className={cn(
                'px-3 py-1 rounded-full font-mono text-[11px] font-medium',
                row.highlight
                  ? 'bg-[var(--df-accent)] text-white'
                  : 'bg-[var(--df-bg-cream)] text-[var(--df-ink-primary)]'
              )}
            >
              {row.stage}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
