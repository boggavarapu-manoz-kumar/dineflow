import type { ApiResponse, LoginResponse } from '@/types/api';
import { sessionStore } from '@/lib/auth/session';

/**
 * Supports either direct monolith (`http://localhost:8080/api/v1`)
 * or API Gateway (`http://localhost:8090/api/v1`) via VITE_API_BASE_URL.
 */
export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://localhost:8080/api/v1';

export class ApiError extends Error {
  readonly status: number;
  readonly errorCode?: string;
  readonly retryAfterSeconds?: number;

  constructor(message: string, status: number, errorCode?: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  authMode?: 'staff' | 'guest' | 'none';
  includeCredentials?: boolean;
  idempotencyKey?: string;
  skipRefreshRetry?: boolean;
  timeoutMs?: number;
}

let inflightRefresh: Promise<string | null> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null) {
  sessionExpiredHandler = handler;
}

async function refreshStaffAccessToken(): Promise<string | null> {
  if (!inflightRefresh) {
    inflightRefresh = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const json = (await res.json().catch(() => null)) as ApiResponse<LoginResponse> | null;
        if (json?.success && json.data?.accessToken) {
          sessionStore.setStaffToken(json.data.accessToken);
          return json.data.accessToken;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        inflightRefresh = null;
      });
  }
  return inflightRefresh;
}

function generateCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `web-${crypto.randomUUID()}`;
  }
  return `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    body,
    authMode = 'staff',
    includeCredentials = false,
    idempotencyKey,
    skipRefreshRetry = false,
    timeoutMs = 20_000,
    signal: callerSignal,
    headers: customHeaders,
    ...rest
  } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Correlation-ID': generateCorrelationId(),
    ...(customHeaders as Record<string, string> | undefined),
  };

  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  const branchId = sessionStore.getActiveBranchId();
  if (branchId && authMode === 'staff' && !headers['X-Branch-ID']) {
    headers['X-Branch-ID'] = branchId;
  }

  const token =
    authMode === 'staff'
      ? sessionStore.getStaffToken()
      : authMode === 'guest'
        ? sessionStore.getGuestToken()
        : null;

  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timedOut = false;
  const timeoutId =
    controller && timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  const onCallerAbort = () => controller?.abort();
  if (callerSignal && controller) {
    if (callerSignal.aborted) controller.abort();
    else callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      signal: controller ? controller.signal : callerSignal,
      headers,
      credentials: includeCredentials || authMode === 'staff' ? 'include' : 'omit',
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    });
  } catch (err) {
    if (timedOut) {
      throw new ApiError('Request timed out. Please check your connection and try again.', 408, 'REQUEST_TIMEOUT');
    }
    throw err;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    if (callerSignal && controller) callerSignal.removeEventListener('abort', onCallerAbort);
  }

  // Single-flight silent refresh on 401 for staff requests
  if (response.status === 401 && authMode === 'staff' && !skipRefreshRetry && !path.startsWith('/auth/')) {
    const newToken = await refreshStaffAccessToken();
    if (newToken) {
      return apiRequest<T>(path, { ...options, skipRefreshRetry: true });
    }
    sessionStore.clearStaff();
    sessionExpiredHandler?.();
  }

  const retryHeader = response.headers.get('Retry-After');
  const retryAfterSeconds = retryHeader ? Number(retryHeader) : undefined;
  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok || (payload && payload.success === false)) {
    throw new ApiError(
      payload?.message || payload?.errorCode || `Request failed with status ${response.status}`,
      response.status,
      payload?.errorCode,
      Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined
    );
  }

  if (payload && 'data' in payload) {
    return payload.data;
  }
  return payload as unknown as T;
}
