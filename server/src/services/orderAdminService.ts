import type {
  AdminOrderMutationResponse,
  AdminOrdersResponse,
  AdminOrdersStats,
  Order,
  OrderItemSnapshot,
  OrderStatus,
  OrderStatusFilter,
} from '../../../shared/types.js';
import { supabase } from '../config/supabase.js';
import { HttpError } from '../middleware/errorHandler.js';

const ORDER_COLUMNS =
  'id, order_code, vendor_id, customer_name, customer_phone, delivery_zone, delivery_address, order_notes, delivery_fee, subtotal, total, items, status, created_at';

const MAX_ADMIN_ORDERS_LIMIT = 200;

const VALID_STATUSES = new Set<OrderStatus>(['pending', 'paid', 'delivered', 'cancelled']);

const lagosPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Africa/Lagos',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export interface OrderStatRow {
  status: string;
  total: number;
  created_at: string;
}

/**
 * Returns the UTC ISO timestamp for 00:00:00 today in Africa/Lagos (WAT, UTC+1).
 */
export function getLagosStartOfTodayIso(now: Date = new Date()): string {
  const parts = lagosPartsFormatter.formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';

  return new Date(`${year}-${month}-${day}T00:00:00+01:00`).toISOString();
}

/**
 * Computes vendor summary strip metrics:
 * - ordersToday: non-cancelled orders created since 00:00 WAT today
 * - pendingCount: all open pending orders across all days (or explicit exact count)
 * - paidRevenueToday: sum of total for today's paid + delivered orders
 */
export function computeAdminOrdersStats(
  rows: OrderStatRow[],
  startOfTodayIso: string,
  exactPendingCount?: number,
): AdminOrdersStats {
  const startOfTodayMs = Date.parse(startOfTodayIso);

  let ordersToday = 0;
  let computedPendingCount = 0;
  let paidRevenueToday = 0;

  for (const row of rows) {
    const status = String(row.status);
    const createdAtMs = Date.parse(row.created_at);
    const isToday = Number.isFinite(createdAtMs) && createdAtMs >= startOfTodayMs;

    if (status === 'pending') {
      computedPendingCount += 1;
    }

    if (isToday && status !== 'cancelled') {
      ordersToday += 1;
    }

    if (isToday && (status === 'paid' || status === 'delivered')) {
      const safeTotal = Number.isFinite(Number(row.total)) ? Math.max(0, Math.round(Number(row.total))) : 0;
      paidRevenueToday += safeTotal;
    }
  }

  return {
    ordersToday,
    pendingCount: exactPendingCount !== undefined ? Math.max(0, exactPendingCount) : computedPendingCount,
    paidRevenueToday,
  };
}

function normalizeOrderItems(raw: unknown): OrderItemSnapshot[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .filter((entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null)
    .map((entry) => ({
      productId: String(entry.productId ?? ''),
      name: String(entry.name ?? 'Item'),
      qty: Math.max(1, Math.round(Number(entry.qty ?? 1))),
      unitPrice: Math.max(0, Math.round(Number(entry.unitPrice ?? 0))),
    }));
}

function normalizeStatus(raw: unknown): OrderStatus {
  const candidate = String(raw ?? 'pending') as OrderStatus;
  return VALID_STATUSES.has(candidate) ? candidate : 'pending';
}

function mapOrderRow(row: Record<string, unknown>): Order {
  return {
    id: String(row.id),
    order_code: String(row.order_code),
    vendor_id: String(row.vendor_id),
    customer_name: String(row.customer_name ?? ''),
    customer_phone: String(row.customer_phone ?? ''),
    delivery_zone: String(row.delivery_zone ?? ''),
    delivery_address: typeof row.delivery_address === 'string' ? row.delivery_address : '',
    order_notes: typeof row.order_notes === 'string' && row.order_notes.trim() ? row.order_notes : null,
    delivery_fee: Math.max(0, Math.round(Number(row.delivery_fee ?? 0))),
    subtotal: Math.max(0, Math.round(Number(row.subtotal ?? 0))),
    total: Math.max(0, Math.round(Number(row.total ?? 0))),
    items: normalizeOrderItems(row.items),
    status: normalizeStatus(row.status),
    created_at: String(row.created_at ?? ''),
  };
}

export async function getVendorOrdersStats(vendorId: string): Promise<AdminOrdersStats> {
  const startOfTodayIso = getLagosStartOfTodayIso();

  // Separate exact pending head-count from today's orders so old pending orders
  // cannot push the query over PostgREST's 1,000-row page limit.
  const [pendingCountResult, todayRowsResult] = await Promise.all([
    supabase
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('vendor_id', vendorId)
      .eq('status', 'pending'),
    supabase
      .from('orders')
      .select('status, total, created_at')
      .eq('vendor_id', vendorId)
      .gte('created_at', startOfTodayIso),
  ]);

  if (pendingCountResult.error || todayRowsResult.error) {
    console.error('[admin-orders] Failed to load order summary stats:', {
      pendingError: pendingCountResult.error,
      todayError: todayRowsResult.error,
    });
    throw new HttpError(
      500,
      'Unable to load today’s order summary right now. Please try again.',
      undefined,
      'ORDER_STATS_FAILED',
    );
  }

  const statRows: OrderStatRow[] = (todayRowsResult.data ?? []).map((row) => ({
    status: String(row.status),
    total: Math.max(0, Math.round(Number(row.total ?? 0))),
    created_at: String(row.created_at ?? ''),
  }));

  return computeAdminOrdersStats(statRows, startOfTodayIso, pendingCountResult.count ?? 0);
}

export async function listVendorOrders(
  vendorId: string,
  statusFilter: OrderStatusFilter,
  offset = 0,
): Promise<AdminOrdersResponse> {
  const safeOffset = Math.max(0, Math.floor(offset));
  let ordersQuery = supabase
    .from('orders')
    .select(ORDER_COLUMNS)
    .eq('vendor_id', vendorId)
    .order('created_at', { ascending: false })
    .range(safeOffset, safeOffset + MAX_ADMIN_ORDERS_LIMIT);

  if (statusFilter !== 'all') {
    ordersQuery = ordersQuery.eq('status', statusFilter);
  }

  const [ordersResult, stats] = await Promise.all([ordersQuery, getVendorOrdersStats(vendorId)]);

  if (ordersResult.error) {
    console.error('[admin-orders] Failed to load orders:', ordersResult.error);
    throw new HttpError(
      500,
      'Unable to load your orders right now. Please try again.',
      undefined,
      'ORDERS_LOAD_FAILED',
    );
  }

  const rawRows = ordersResult.data ?? [];
  const hasMore = rawRows.length > MAX_ADMIN_ORDERS_LIMIT;
  const pageRows = hasMore ? rawRows.slice(0, MAX_ADMIN_ORDERS_LIMIT) : rawRows;

  const orders: Order[] = pageRows.map((row) =>
    mapOrderRow(row as Record<string, unknown>),
  );

  return { stats, orders, hasMore };
}

export async function updateVendorOrderStatus(
  vendorId: string,
  orderId: string,
  status: OrderStatus,
): Promise<AdminOrderMutationResponse> {
  const { data, error } = await supabase
    .from('orders')
    .update({ status })
    .eq('id', orderId)
    .eq('vendor_id', vendorId)
    .select(ORDER_COLUMNS)
    .maybeSingle();

  if (error) {
    console.error('[admin-orders] Failed to update order status:', error);
    throw new HttpError(
      500,
      'Could not update the order status right now. Please try again.',
      undefined,
      'ORDER_UPDATE_FAILED',
    );
  }

  if (!data) {
    throw new HttpError(404, 'Order not found', undefined, 'ORDER_NOT_FOUND');
  }

  const order = mapOrderRow(data as Record<string, unknown>);

  // The order status write already succeeded; degrade stats gracefully if a
  // transient stats error occurs so we never report 500 for a committed update.
  let stats: AdminOrdersStats | null = null;
  try {
    stats = await getVendorOrdersStats(vendorId);
  } catch (statsErr) {
    console.warn('[admin-orders] Status updated but stats refresh failed:', statsErr);
  }

  return { order, stats };
}
