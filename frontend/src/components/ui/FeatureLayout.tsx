import React from 'react';
import { cn } from '@/design-system/cn';

export interface SplitFeatureProps {
  media: React.ReactNode;
  content: React.ReactNode;
  mediaPosition?: 'left' | 'right';
  proportion?: '5/7' | '6/6' | '7/5';
  className?: string;
}

export const SplitFeature: React.FC<SplitFeatureProps> = ({
  media,
  content,
  mediaPosition = 'right',
  proportion = '5/7',
  className,
}) => {
  const contentCols =
    proportion === '5/7' ? 'lg:col-span-5' : proportion === '7/5' ? 'lg:col-span-7' : 'lg:col-span-6';
  const mediaCols =
    proportion === '5/7' ? 'lg:col-span-7' : proportion === '7/5' ? 'lg:col-span-5' : 'lg:col-span-6';

  return (
    <div className={cn('grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center', className)}>
      <div className={cn(contentCols, mediaPosition === 'left' && 'lg:order-2')}>{content}</div>
      <div className={cn(mediaCols, mediaPosition === 'left' && 'lg:order-1')}>{media}</div>
    </div>
  );
};

export interface IndexListItem {
  index: string;
  label: string;
  title: string;
  description: string;
}

export interface EditorialIndexListProps {
  items: IndexListItem[];
  className?: string;
}

export const EditorialIndexList: React.FC<EditorialIndexListProps> = ({ items, className }) => (
  <ol className={cn('divide-y divide-[var(--df-border-subtle)] border-y border-[var(--df-border-subtle)]', className)}>
    {items.map((item) => (
      <li
        key={item.index}
        className="py-7 sm:py-9 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-baseline"
      >
        <div className="md:col-span-2 flex items-center gap-3">
          <span className="df-type-label text-[var(--df-accent)]">{item.index}</span>
          <span className="df-type-label text-[var(--df-ink-muted)] md:hidden">{item.label}</span>
        </div>
        <div className="md:col-span-4">
          <span className="hidden md:block df-type-label text-[var(--df-ink-muted)] mb-1.5">
            {item.label}
          </span>
          <h3 className="df-type-subheading text-[var(--df-ink-primary)]">{item.title}</h3>
        </div>
        <p className="md:col-span-6 df-type-supporting text-[var(--df-ink-secondary)]">
          {item.description}
        </p>
      </li>
    ))}
  </ol>
);
