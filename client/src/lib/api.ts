import type {
  AdminSessionResponse,
  ApiErrorResponse,
  CreateOrderRequest,
  CreateOrderResponse,
  StoreResponse,
} from '@shared/types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  const headers = new Headers(init.headers);
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (!isFormData && init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errBody = parsed as Partial<ApiErrorResponse> | null;
    throw new ApiError(
      response.status,
      errBody?.error || `Request failed (${response.status})`,
      errBody?.details,
    );
  }

  return parsed as T;
}

export function fetchStore(slug: string, signal?: AbortSignal): Promise<StoreResponse> {
  return apiFetch<StoreResponse>(`/api/stores/${encodeURIComponent(slug)}`, { signal });
}

export function createOrder(
  slug: string,
  payload: CreateOrderRequest,
): Promise<CreateOrderResponse> {
  return apiFetch<CreateOrderResponse>(`/api/stores/${encodeURIComponent(slug)}/orders`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function adminLogin(slug: string, pin: string): Promise<AdminSessionResponse> {
  return apiFetch<AdminSessionResponse>(`/api/stores/${encodeURIComponent(slug)}/admin/login`, {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
}

export function adminLogout(slug: string): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(`/api/stores/${encodeURIComponent(slug)}/admin/logout`, {
    method: 'POST',
  });
}

export function fetchAdminSession(
  slug: string,
  signal?: AbortSignal,
): Promise<AdminSessionResponse> {
  return apiFetch<AdminSessionResponse>(`/api/stores/${encodeURIComponent(slug)}/admin/me`, {
    signal,
  });
}
