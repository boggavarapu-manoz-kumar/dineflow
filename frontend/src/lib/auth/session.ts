/**
 * Strict in-memory token storage.
 * - Staff refresh token (`__Host-DineFlow-RT`) lives exclusively in an HttpOnly cookie managed by Spring Boot.
 * - Staff access token is kept in memory only (never written to localStorage).
 * - Guest session token is kept separately in memory for customer QR flows.
 */

let staffAccessToken: string | null = null;
let guestAccessToken: string | null = null;
let activeBranchHeader: string | null = null;

export const sessionStore = {
  getStaffToken: (): string | null => staffAccessToken,
  setStaffToken: (token: string | null): void => {
    staffAccessToken = token;
  },
  getGuestToken: (): string | null => guestAccessToken,
  setGuestToken: (token: string | null): void => {
    guestAccessToken = token;
  },
  getActiveBranchId: (): string | null => activeBranchHeader,
  setActiveBranchId: (branchId: string | null): void => {
    activeBranchHeader = branchId;
  },
  clearStaff: (): void => {
    staffAccessToken = null;
    activeBranchHeader = null;
  },
  clearGuest: (): void => {
    guestAccessToken = null;
  },
};
