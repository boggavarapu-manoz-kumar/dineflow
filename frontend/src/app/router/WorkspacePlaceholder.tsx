import React from 'react';
import { SurfaceCard } from '@/components/shared/DataSurface';
import { StatusBadge } from '@/components/shared/FeedbackStates';

export interface WorkspacePlaceholderProps {
  moduleName: string;
  phaseNote: string;
  endpoints: string[];
  dark?: boolean;
}

/**
 * Clean Phase 08 foundation route shell.
 * Zero mock data — documents the exact verified backend endpoints ready for feature implementation.
 */
export const WorkspacePlaceholder: React.FC<WorkspacePlaceholderProps> = ({
  moduleName,
  phaseNote,
  endpoints,
  dark = false,
}) => (
  <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <span className="df-type-label text-[var(--df-accent)]">Phase 08 · Route Foundation</span>
        <h1
          className={`df-type-section mt-1 ${
            dark ? 'text-[var(--df-ink-on-dark)]' : 'text-[var(--df-ink-primary)]'
          }`}
        >
          {moduleName}
        </h1>
      </div>
      <StatusBadge tone={dark ? 'dark' : 'neutral'}>Awaiting Feature Phase</StatusBadge>
    </div>

    <SurfaceCard
      title="Backend Integration Contract"
      subtitle={phaseNote}
      className={dark ? 'bg-[#1A1816] border-white/10 text-white' : undefined}
    >
      <ul className="space-y-2 font-mono text-xs">
        {endpoints.map((ep) => (
          <li
            key={ep}
            className={`px-3 py-2 rounded-[var(--df-radius-sm)] ${
              dark ? 'bg-white/5 text-white/85' : 'bg-[var(--df-bg-ivory)] text-[var(--df-ink-primary)]'
            }`}
          >
            {ep}
          </li>
        ))}
      </ul>
    </SurfaceCard>
  </div>
);
