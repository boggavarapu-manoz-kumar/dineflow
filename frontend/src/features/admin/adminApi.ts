import { apiRequest } from '@/lib/api/client';
import type { CustomerOrderResponse } from '@/features/customer/customerApi';

export type ReportPeriodType = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface PaymentMethodBreakdown {
  paymentMethod: string;
  transactionCount: number;
  confirmedAmount: number;
}

export interface BranchSalesSummary {
  branchId: string;
  branchName: string;
  billCount: number;
  grossSales: number;
  discountTotal: number;
  netSales: number;
  totalBillValue: number;
  confirmedCollection: number;
  refundTotal: number;
  netConfirmedCollection: number;
  outstandingBalance: number;
}

export interface SalesTrendPoint {
  bucketLabel: string;
  billCount: number;
  grossSales: number;
  netSales: number;
  totalBillValue: number;
}

export interface FinancialReportResponse {
  tenantId: string;
  branchId?: string | null;
  periodType: string;
  fromDate: string;
  toDate: string;
  timezone?: string;
  currencyCode: string;
  billCount: number;
  grossSales: number;
  discountTotal: number;
  netSales: number;
  serviceChargeTotal: number;
  taxTotal: number;
  totalBillValue: number;
  averageBillValue: number;
  outstandingBillCount: number;
  outstandingBalance: number;
  confirmedCollectionTotal: number;
  cashCollectionTotal: number;
  onlineCollectionTotal: number;
  refundCount: number;
  refundTotal: number;
  netConfirmedCollection: number;
  totalOrderCount: number;
  totalOrderValue: number;
  cancelledOrderCount: number;
  cancelledOrderValue: number;
  paymentMethodBreakdown: PaymentMethodBreakdown[];
  branchBreakdown: BranchSalesSummary[];
  dailyTrend: SalesTrendPoint[];
  monthlyTrend: SalesTrendPoint[];
}

export const adminApi = {
  getFinancialReport: (
    period: ReportPeriodType = 'DAILY',
    branchId?: string | null
  ): Promise<FinancialReportResponse> => {
    const params = new URLSearchParams({ period });
    if (branchId) params.set('branchId', branchId);
    return apiRequest<FinancialReportResponse>(`/reports/financial?${params.toString()}`, {
      authMode: 'staff',
    });
  },

  getActiveOrders: (): Promise<CustomerOrderResponse[]> =>
    apiRequest<CustomerOrderResponse[]>('/waiter/orders', { authMode: 'staff' }),
};
