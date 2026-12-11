import React from 'react';
import { cn } from '@/design-system/cn';

export type ImageAspect = '4/3' | '16/10' | '3/4' | '1/1';

export interface ImageContainerProps {
  src?: string;
  webpSrc?: string;
  mobileWebpSrc?: string;
  alt: string;
  width?: number;
  height?: number;
  aspect?: ImageAspect;
  caption?: string;
  placeholderLabel?: string;
  priority?: boolean;
  className?: string;
}

const aspectMap: Record<ImageAspect, string> = {
  '4/3': 'aspect-[4/3]',
  '16/10': 'aspect-[16/10]',
  '3/4': 'aspect-[3/4]',
  '1/1': 'aspect-square',
};

export const ImageContainer: React.FC<ImageContainerProps> = ({
  src,
  webpSrc,
  mobileWebpSrc,
  alt,
  width = 1024,
  height = 768,
  aspect = '4/3',
  caption,
  placeholderLabel,
  priority = false,
  className,
}) => (
  <figure className={cn('w-full', className)}>
    <div
      className={cn(
        'relative w-full overflow-hidden rounded-[var(--df-radius-md)] bg-[var(--df-bg-cream)] border border-[var(--df-border-subtle)]',
        aspectMap[aspect]
      )}
    >
      {src ? (
        <picture>
          {mobileWebpSrc && <source media="(max-width: 767px)" srcSet={mobileWebpSrc} type="image/webp" />}
          {webpSrc && <source srcSet={webpSrc} type="image/webp" />}
          <img
            src={src}
            alt={alt}
            width={width}
            height={height}
            loading={priority ? 'eager' : 'lazy'}
            decoding={priority ? 'sync' : 'async'}
            fetchPriority={priority ? 'high' : 'auto'}
            className="h-full w-full object-cover"
          />
        </picture>
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="h-full w-full flex flex-col items-center justify-center p-6 text-center"
        >
          <span className="df-type-label text-[var(--df-ink-muted)]">
            {placeholderLabel || 'EDITORIAL PHOTOGRAPHY'}
          </span>
          <span className="mt-2 df-type-supporting text-[var(--df-ink-secondary)] max-w-xs">
            {alt}
          </span>
        </div>
      )}
    </div>
    {caption && (
      <figcaption className="mt-2.5 text-xs text-[var(--df-ink-muted)] leading-relaxed">
        {caption}
      </figcaption>
    )}
  </figure>
);
