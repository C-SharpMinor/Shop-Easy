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
  CreateOrderRequest,
  CreateOrderResponse,
  CreateProductRequest,
  OrderStatus,
  OrderStatusFilter,
  StoreResponse,
  UpdateProductRequest,
  UpdateVendorSettingsRequest,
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
  });
}

export function fetchAdminOrders(
  slug: string,
  status: OrderStatusFilter = 'all',
  signal?: AbortSignal,
): Promise<AdminOrdersResponse> {
  const query = new URLSearchParams({ status }).toString();
  return apiFetch<AdminOrdersResponse>(
    `/api/stores/${encodeURIComponent(slug)}/admin/orders?${query}`,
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
