import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { DataTable, SurfaceCard } from '@/components/shared/DataSurface';
import { ErrorState, PageSkeleton, StatusBadge } from '@/components/shared/FeedbackStates';
import { platformApi } from './platformApi';

export const PlatformLocksPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const { data: locks = [], isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['platform-locks'],
    queryFn: platformApi.getSchedulerLocks,
    retry: false,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return locks;
    return locks.filter(
      (l) => l.name.toLowerCase().includes(q) || l.lockedBy.toLowerCase().includes(q)
    );
  }, [locks, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="df-type-label text-[var(--df-accent)]">Distributed Scheduling</span>
          <h1 className="df-type-section text-[var(--df-ink-primary)] mt-1">ShedLock Lease Inspector</h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      <SurfaceCard title="Active & Historical Leases" subtitle="Multi-replica mutual exclusion state from shedlock table">
        <div className="relative max-w-sm mb-4">
          <Search className="h-4 w-4 text-[var(--df-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by lock name or node…"
            aria-label="Filter scheduler locks"
            className="w-full h-10 pl-9 pr-3 rounded-[var(--df-radius-sm)] border border-[var(--df-border-strong)] bg-[var(--df-bg-ivory)] text-sm"
          />
        </div>

        {isLoading ? (
          <PageSkeleton rows={3} />
        ) : error ? (
          <ErrorState
            title="Unable to inspect ShedLock leases"
            message={error instanceof Error ? error.message : 'Network error'}
            onRetry={() => refetch()}
          />
        ) : (
          <DataTable
            rows={filtered}
            rowKey={(l) => l.name}
            emptyMessage="No ShedLock leases recorded."
            columns={[
              { key: 'name', header: 'Lock Name', render: (l) => <span className="font-mono text-xs font-semibold">{l.name}</span> },
              { key: 'holder', header: 'Locked By', render: (l) => <span className="font-mono text-xs">{l.lockedBy}</span> },
              {
                key: 'status',
                header: 'State',
                render: (l) => <StatusBadge tone={l.active ? 'accent' : 'neutral'}>{l.active ? 'ACTIVE' : 'IDLE'}</StatusBadge>,
              },
              {
                key: 'until',
                header: 'Lock Until',
                align: 'right',
                render: (l) => new Date(l.lockUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              },
            ]}
          />
        )}
      </SurfaceCard>
    </div>
  );
};
