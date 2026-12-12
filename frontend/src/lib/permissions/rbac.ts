import type { RoleCode, UserProfile } from '@/types/api';

/**
 * Exact Spring Security authority strings verified from backend @PreAuthorize annotations.
 */
export const PERMISSIONS = {
  // Platform
  PLATFORM_MANAGE: 'PLATFORM_MANAGE',

  // Menu
  MENU_VIEW: 'MENU_VIEW',
  MENU_MANAGE: 'MENU_MANAGE',

  // Customer
  CUSTOMER_MENU_VIEW: 'CUSTOMER_MENU_VIEW',
  CUSTOMER_ORDER_CREATE: 'CUSTOMER_ORDER_CREATE',
  CUSTOMER_ORDER_VIEW_OWN: 'CUSTOMER_ORDER_VIEW_OWN',

  // Orders, Waiter & Kitchen
  ORDER_VIEW: 'ORDER_VIEW',
  ORDER_MANAGE: 'ORDER_MANAGE',
  WAITER_VIEW: 'WAITER_VIEW',
  WAITER_ASSIGN: 'WAITER_ASSIGN',
  KITCHEN_VIEW: 'KITCHEN_VIEW',
  KITCHEN_UPDATE: 'KITCHEN_UPDATE',

  // Billing, Invoices, Payments, Refunds
  BILL_VIEW: 'BILL_VIEW',
  BILL_CREATE: 'BILL_CREATE',
  BILL_VOID: 'BILL_VOID',
  BILL_COLLECT_PAYMENT: 'BILL_COLLECT_PAYMENT',
  INVOICE_VIEW: 'INVOICE_VIEW',
  INVOICE_GENERATE: 'INVOICE_GENERATE',
  INVOICE_CANCEL: 'INVOICE_CANCEL',
  PAYMENT_VIEW: 'PAYMENT_VIEW',
  PAYMENT_PROCESS: 'PAYMENT_PROCESS',
  REFUND_REQUEST: 'REFUND_REQUEST',
  REFUND_APPROVE: 'REFUND_APPROVE',
  REFUND_EXECUTE: 'REFUND_EXECUTE',

  // Promotions & Financial Reporting
  PROMOTION_VIEW: 'PROMOTION_VIEW',
  PROMOTION_MANAGE: 'PROMOTION_MANAGE',
  PROMOTION_APPLY: 'PROMOTION_APPLY',
  REPORT_FINANCIAL_VIEW: 'REPORT_FINANCIAL_VIEW',
  REPORT_FINANCIAL_EXPORT: 'REPORT_FINANCIAL_EXPORT',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLES: Record<RoleCode, RoleCode> = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  PLATFORM_SUPPORT: 'PLATFORM_SUPPORT',
  HOTEL_OWNER: 'HOTEL_OWNER',
  HOTEL_ADMIN: 'HOTEL_ADMIN',
  BRANCH_MANAGER: 'BRANCH_MANAGER',
  CASHIER: 'CASHIER',
  WAITER: 'WAITER',
  KITCHEN_STAFF: 'KITCHEN_STAFF',
  CUSTOMER_GUEST: 'CUSTOMER_GUEST',
};

export function hasPermission(user: UserProfile | null, permission: string): boolean {
  if (!user) return false;
  return user.permissions.includes(permission) || user.role === permission;
}

export function hasAnyPermission(user: UserProfile | null, permissions: string[]): boolean {
  if (!user || permissions.length === 0) return false;
  return permissions.some((p) => hasPermission(user, p));
}

export function hasRole(user: UserProfile | null, roles: string[]): boolean {
  if (!user) return false;
  return roles.includes(user.role);
}

export function resolveDefaultRouteForRole(role?: string | null): string {
  switch (role) {
    case ROLES.WAITER:
      return '/waiter/dashboard';
    case ROLES.KITCHEN_STAFF:
      return '/kitchen/kds';
    case ROLES.SUPER_ADMIN:
    case ROLES.PLATFORM_SUPPORT:
      return '/platform/dashboard';
    case ROLES.CASHIER:
      return '/admin/billing';
    case ROLES.BRANCH_MANAGER:
    case ROLES.HOTEL_ADMIN:
    case ROLES.HOTEL_OWNER:
      return '/admin/dashboard';
    default:
      return '/';
  }
}
