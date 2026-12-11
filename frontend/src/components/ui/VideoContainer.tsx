import React from 'react';
import { Play } from 'lucide-react';
import { cn } from '@/design-system/cn';

export type VideoAspect = '16/9' | '21/9' | '4/5';

export interface VideoContainerProps {
  src?: string;
  webmSrc?: string;
  poster?: string;
  title: string;
  caption?: string;
  durationLabel?: string;
  aspect?: VideoAspect;
  onPlayClick?: () => void;
  className?: string;
}

const aspectMap: Record<VideoAspect, string> = {
  '16/9': 'aspect-video',
  '21/9': 'aspect-[21/9]',
  '4/5': 'aspect-[4/5]',
};

export const VideoContainer: React.FC<VideoContainerProps> = ({
  src,
  webmSrc,
  poster,
  title,
  caption,
  durationLabel,
  aspect = '16/9',
  onPlayClick,
  className,
}) => (
  <figure className={cn('w-full', className)}>
    <div
      className={cn(
        'relative w-full overflow-hidden rounded-[var(--df-radius-lg)] bg-[var(--df-bg-near-black)] border border-[var(--df-border-subtle)] shadow-[var(--df-shadow-md)]',
        aspectMap[aspect]
      )}
    >
      {src || webmSrc ? (
        <video
          className="h-full w-full object-cover"
          poster={poster}
          muted
          loop
          playsInline
          autoPlay
          aria-label={title}
        >
          {webmSrc && <source src={webmSrc} type="video/webm" />}
          {src && <source src={src} type="video/mp4" />}
        </video>
      ) : (
        <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center bg-[var(--df-bg-charcoal)]">
          <span className="df-type-label text-[var(--df-ink-on-dark-muted)] mb-3">
            PRODUCT WALKTHROUGH STAGE
          </span>
          <p className="df-type-subheading text-[var(--df-ink-on-dark)] max-w-md">{title}</p>
          {durationLabel && (
            <span className="mt-2 text-xs text-[var(--df-ink-on-dark-muted)] font-mono">
              {durationLabel} · 1920×1080
            </span>
          )}
        </div>
      )}

      {onPlayClick && (
        <button
          type="button"
          onClick={onPlayClick}
          aria-label={`Play ${title}`}
          className="group absolute bottom-5 left-5 sm:bottom-7 sm:left-7 inline-flex items-center gap-3 rounded-[var(--df-radius-pill)] bg-[var(--df-bg-ivory)]/95 px-4 py-2.5 text-[var(--df-ink-primary)] shadow-[var(--df-shadow-sm)] transition-transform duration-[var(--df-duration-fast)] hover:scale-[1.02] cursor-pointer"
        >
          <span className="h-8 w-8 rounded-full bg-[var(--df-accent)] text-[var(--df-accent-ink)] flex items-center justify-center">
            <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
          </span>
          <span className="df-type-button pr-1">
            Watch Walkthrough{durationLabel ? ` · ${durationLabel}` : ''}
          </span>
        </button>
      )}
    </div>

    {caption && (
      <figcaption className="mt-3 flex items-center justify-between gap-4 text-xs text-[var(--df-ink-muted)]">
        <span>{caption}</span>
        {durationLabel && <span className="font-mono shrink-0">{durationLabel}</span>}
      </figcaption>
    )}
  </figure>
);
