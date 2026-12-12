/**
 * Exact TypeScript contracts matching the DineFlow Spring Boot backend DTOs.
 * Do not invent fields or endpoints that do not exist in backend/src/main/java/com/dineflow.
 */

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  errorCode?: string;
  timestamp?: string;
}

export type RoleCode =
  | 'SUPER_ADMIN'
  | 'PLATFORM_SUPPORT'
  | 'HOTEL_OWNER'
  | 'HOTEL_ADMIN'
  | 'BRANCH_MANAGER'
  | 'CASHIER'
  | 'WAITER'
  | 'KITCHEN_STAFF'
  | 'CUSTOMER_GUEST';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  status: string;
  activeTenantId: string | null;
  branchId: string | null;
  role: RoleCode | string;
  permissions: string[];
}

export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
  user: UserProfile;
}

export interface CustomerSessionResponse {
  guestToken: string;
  sessionId: string;
  tenantId: string;
  branchId: string | null;
  tableNumber: string;
  customerName: string;
  expiresAt: string;
}

export interface HealthResponse {
  status: string;
  appName: string;
  version: string;
  environment: string;
  details?: Record<string, string>;
}
