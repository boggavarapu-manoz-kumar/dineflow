import { API_BASE_URL, apiRequest } from '@/lib/api/client';
import { sessionStore } from '@/lib/auth/session';
import type { FinancialReportResponse } from '@/features/admin/adminApi';

export type FullReportPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM';

export interface ReportFilterParams {
  period: FullReportPeriod;
  fromDate?: string;
  toDate?: string;
  branchId?: string | null;
  paymentMethod?: string;
  timezone?: string;
}

function buildQuery(params: ReportFilterParams): string {
  const qs = new URLSearchParams({ period: params.period });
  if (params.period === 'CUSTOM') {
    if (params.fromDate) qs.set('fromDate', params.fromDate);
    if (params.toDate) qs.set('toDate', params.toDate);
  }
  if (params.branchId) qs.set('branchId', params.branchId);
  if (params.paymentMethod) qs.set('paymentMethod', params.paymentMethod);
  if (params.timezone) qs.set('timezone', params.timezone);
  return qs.toString();
}

async function downloadAuthenticatedFile(url: string, fallbackFilename: string): Promise<void> {
  const token = sessionStore.getStaffToken();
  const res = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) throw new Error(`Export failed (HTTP ${res.status})`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export const reportsApi = {
  getFinancialReport: (params: ReportFilterParams): Promise<FinancialReportResponse> =>
    apiRequest<FinancialReportResponse>(`/reports/financial?${buildQuery(params)}`, {
      authMode: 'staff',
    }),

  exportCsv: (params: ReportFilterParams): Promise<void> =>
    downloadAuthenticatedFile(
      `${API_BASE_URL}/reports/financial/export/csv?${buildQuery(params)}`,
      `dineflow-financial-report-${params.period.toLowerCase()}.csv`
    ),

  exportPdf: (params: ReportFilterParams): Promise<void> =>
    downloadAuthenticatedFile(
      `${API_BASE_URL}/reports/financial/export/pdf?${buildQuery(params)}`,
      `dineflow-financial-report-${params.period.toLowerCase()}.pdf`
    ),
};
