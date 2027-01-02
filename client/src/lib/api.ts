import type {
  AdminDeleteProductResponse,
  AdminOrderMutationResponse,
  AdminOrdersResponse,
  AdminProductResponse,
  AdminProductsResponse,
  AdminSessionResponse,
  AdminSettingsResponse,
  AdminUploadResponse,
  ApiErrorResponse,
  ApiValidationIssue,
  CreateOrderRequest,
  CreateOrderResponse,
  CreateProductRequest,
  OrderStatus,
  OrderStatusFilter,
  StoreResponse,
  UpdateProductRequest,
  UpdateVendorSettingsRequest,
} from '@shared/types';

const API_BASE_URL = String(import.meta.env?.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export const CSRF_HEADER_NAME = 'X-Requested-With';
export const CSRF_HEADER_VALUE = 'ShopEasy';
export const DEFAULT_REQUEST_TIMEOUT_MS = 20_000;
export const UPLOAD_REQUEST_TIMEOUT_MS = 45_000;

export interface ApiErrorOptions {
  details?: unknown;
  code?: string;
  retryAfterSeconds?: number;
  fieldErrors?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;
  readonly code?: string;
  readonly retryAfterSeconds?: number;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, message: string, options: ApiErrorOptions = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = options.details;
    this.code = options.code;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.fieldErrors = options.fieldErrors ?? {};
  }
}

export function extractValidationIssues(details: unknown): ApiValidationIssue[] {
  if (!Array.isArray(details)) {
    return [];
  }

  return details
    .filter((entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null)
    .filter((entry) => typeof entry.message === 'string' && entry.message.trim().length > 0)
    .map((entry) => ({
      path: typeof entry.path === 'string' ? entry.path : '',
      message: String(entry.message).trim(),
    }));
}

export function parseRetryAfterHeader(headerValue: string | null): number | undefined {
  if (!headerValue) {
    return undefined;
  }
  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number.parseInt(trimmed, 10);
    return seconds > 0 ? seconds : undefined;
  }
  const parsedDateMs = Date.parse(trimmed);
  if (Number.isFinite(parsedDateMs)) {
    const deltaSeconds = Math.ceil((parsedDateMs - Date.now()) / 1000);
    return deltaSeconds > 0 ? deltaSeconds : undefined;
  }
  return undefined;
}

export function getFallbackStatusMessage(status: number): string {
  switch (status) {
    case 400:
      return 'Please check the information you entered and try again.';
    case 401:
      return 'Your admin session expired. Please enter your 6-digit PIN again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested store or item could not be found.';
    case 408:
      return 'This request took too long. Check your connection and try again.';
    case 409:
      return 'Store details changed while you were editing. Please review and try again.';
    case 413:
      return 'The file or message you submitted is too large.';
    case 429:
      return 'Too many requests right now. Please wait a moment and try again.';
    case 502:
    case 503:
    case 504:
      return 'ShopEasy is starting up or temporarily busy. Please try again in a few seconds.';
    default:
      return status >= 500
        ? 'Something went wrong on our side. Please try again in a moment.'
        : 'Unable to complete your request right now. Please try again.';
  }
}

export function buildApiErrorFromResponse(
  status: number,
  parsedBody: unknown,
  retryAfterHeader: string | null = null,
): ApiError {
  const errBody =
    typeof parsedBody === 'object' && parsedBody !== null
      ? (parsedBody as Partial<ApiErrorResponse>)
      : null;

  const issues = extractValidationIssues(errBody?.details);
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    if (issue.path && !fieldErrors[issue.path]) {
      fieldErrors[issue.path] = issue.message;
    }
  }

  const rawError = typeof errBody?.error === 'string' ? errBody.error.trim() : '';
  const isGenericValidationError = rawError.toLowerCase() === 'validation failed';

  const message =
    (isGenericValidationError && issues[0]?.message) ||
    (rawError && !isGenericValidationError ? rawError : '') ||
    issues[0]?.message ||
    getFallbackStatusMessage(status);

  return new ApiError(status, message, {
    details: errBody?.details,
    code: typeof errBody?.code === 'string' ? errBody.code : undefined,
    retryAfterSeconds: parseRetryAfterHeader(retryAfterHeader),
    fieldErrors,
  });
}

export interface ApiFetchOptions extends RequestInit {
  timeoutMs?: number;
}

export async function apiFetch<T>(path: string, init: ApiFetchOptions = {}): Promise<T> {
  const { timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, signal: callerSignal, ...fetchInit } = init;
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  const headers = new Headers(fetchInit.headers);
  if (!headers.has(CSRF_HEADER_NAME)) {
    headers.set(CSRF_HEADER_NAME, CSRF_HEADER_VALUE);
  }

  const isFormData = typeof FormData !== 'undefined' && fetchInit.body instanceof FormData;
  if (!isFormData && fetchInit.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const controller = new AbortController();
  let timedOut = false;

  const onCallerAbort = () => {
    controller.abort(callerSignal?.reason);
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }

  const timer =
    timeoutMs > 0
      ? globalThis.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  let response: Response;
  try {
    response = await fetch(url, {
      ...fetchInit,
      headers,
      credentials: 'include',
      signal: controller.signal,
    });
  } catch (err: unknown) {
    if (callerSignal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    if (timedOut) {
      throw new ApiError(
        408,
        'This request took too long. Check your internet connection and try again.',
        { code: 'REQUEST_TIMEOUT' },
      );
    }
    throw new ApiError(
      0,
      'No internet connection or unable to reach ShopEasy right now. Check your network and try again.',
      { code: 'NETWORK_ERROR', details: err instanceof Error ? err.message : undefined },
    );
  } finally {
    if (timer !== null) {
      globalThis.clearTimeout(timer);
    }
    if (callerSignal) {
      callerSignal.removeEventListener('abort', onCallerAbort);
    }
  }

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
    throw buildApiErrorFromResponse(
      response.status,
      parsed,
      response.headers.get('Retry-After'),
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (parsed === null) {
    throw new ApiError(
      502,
      'Unexpected response from the server. Please refresh the page and try again.',
      { code: 'INVALID_RESPONSE' },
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

export function fetchAdminProducts(
  slug: string,
  signal?: AbortSignal,
): Promise<AdminProductsResponse> {
  return apiFetch<AdminProductsResponse>(
    `/api/stores/${encodeURIComponent(slug)}/admin/products`,
    { signal },
  );
}

export function createAdminProduct(
  slug: string,
  payload: CreateProductRequest,
): Promise<AdminProductResponse> {
  return apiFetch<AdminProductResponse>(
    `/api/stores/${encodeURIComponent(slug)}/admin/products`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function updateAdminProduct(
  slug: string,
  productId: string,
  payload: UpdateProductRequest,
): Promise<AdminProductResponse> {
  return apiFetch<AdminProductResponse>(
    `/api/stores/${encodeURIComponent(slug)}/admin/products/${encodeURIComponent(productId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
}

export function deleteAdminProduct(
  slug: string,
  productId: string,
): Promise<AdminDeleteProductResponse> {
  return apiFetch<AdminDeleteProductResponse>(
    `/api/stores/${encodeURIComponent(slug)}/admin/products/${encodeURIComponent(productId)}`,
    {
      method: 'DELETE',
    },
  );
}

export function uploadAdminImage(slug: string, file: File): Promise<AdminUploadResponse> {
  const formData = new FormData();
  formData.append('image', file);

  return apiFetch<AdminUploadResponse>(`/api/stores/${encodeURIComponent(slug)}/admin/upload`, {
    method: 'POST',
    body: formData,
    timeoutMs: UPLOAD_REQUEST_TIMEOUT_MS,
  });
}

export function fetchAdminOrders(
  slug: string,
  status: OrderStatusFilter = 'all',
  signal?: AbortSignal,
  offset = 0,
): Promise<AdminOrdersResponse> {
  const params = new URLSearchParams({ status });
  if (offset > 0) {
    params.set('offset', String(offset));
  }
  return apiFetch<AdminOrdersResponse>(
    `/api/stores/${encodeURIComponent(slug)}/admin/orders?${params.toString()}`,
    { signal },
  );
}

export function updateAdminOrderStatus(
  slug: string,
  orderId: string,
  status: OrderStatus,
): Promise<AdminOrderMutationResponse> {
  return apiFetch<AdminOrderMutationResponse>(
    `/api/stores/${encodeURIComponent(slug)}/admin/orders/${encodeURIComponent(orderId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
  );
}

export function updateAdminSettings(
  slug: string,
  payload: UpdateVendorSettingsRequest,
): Promise<AdminSettingsResponse> {
  return apiFetch<AdminSettingsResponse>(
    `/api/stores/${encodeURIComponent(slug)}/admin/settings`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
}
