import { apiRequest } from '@/lib/api/client';
import type { HealthResponse } from '@/types/api';

export interface SchedulerLockRecord {
  name: string;
  lockedBy: string;
  lockedAt?: string;
  lockUntil: string;
  active: boolean;
}

export interface ReconciliationHistoryRecord {
  id: string;
  jobName: string;
  status: string;
  processedCount?: number;
  failedCount?: number;
  durationMs?: number;
  startedAt: string;
  completedAt?: string | null;
  errorMessage?: string | null;
}

export interface WebhookMetricsRecord {
  totalReceived?: number;
  processedCount?: number;
  failedCount?: number;
  duplicateCount?: number;
  pendingCount?: number;
}

export const platformApi = {
  getHealth: (): Promise<HealthResponse> =>
    apiRequest<HealthResponse>('/health', { authMode: 'none' }),

  getSchedulerLocks: (): Promise<SchedulerLockRecord[]> =>
    apiRequest<SchedulerLockRecord[]>('/payments/reconciliation/locks', { authMode: 'staff' }),

  getReconciliationHistory: (): Promise<ReconciliationHistoryRecord[]> =>
    apiRequest<ReconciliationHistoryRecord[]>('/payments/reconciliation/history', {
      authMode: 'staff',
    }),

  getWebhookMetrics: (): Promise<WebhookMetricsRecord> =>
    apiRequest<WebhookMetricsRecord>('/payments/metrics/webhooks', { authMode: 'staff' }),

  runPaymentReconciliation: () =>
    apiRequest('/payments/reconciliation/run', { method: 'POST', authMode: 'staff' }),

  runRefundReconciliation: () =>
    apiRequest('/payments/reconciliation/refunds/run', { method: 'POST', authMode: 'staff' }),
};
