import type { AdminOrdersStats, Order, OrderStatus, OrderStatusFilter } from '@shared/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { AdminOrderCard } from '../../components/admin/AdminOrderCard';
import { OrdersStatsStrip } from '../../components/admin/OrdersStatsStrip';
import { ApiError, fetchAdminOrders, updateAdminOrderStatus } from '../../lib/api';
import { getContrastTextColor, getSafeAccentColor } from '../../lib/theme';
import { useAdminContext } from './adminContext';

const STATUS_FILTERS: Array<{ value: OrderStatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'paid', label: 'Paid' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  paid: 'Paid',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const EMPTY_STATS: AdminOrdersStats = {
  ordersToday: 0,
  pendingCount: 0,
  paidRevenueToday: 0,
};

interface ToastMessage {
  text: string;
  tone: 'success' | 'error';
}

export function AdminOrdersPage() {
  const { vendor } = useAdminContext();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('all');
  const [loadedFilter, setLoadedFilter] = useState<OrderStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<AdminOrdersStats>(EMPTY_STATS);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [updatingOrderIds, setUpdatingOrderIds] = useState<Set<string>>(() => new Set());
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const durationMs = tone === 'error' ? 5500 : 2800;
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const redirectIfAuthExpired = useCallback(
    (error: unknown): boolean => {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        navigate(`/${encodeURIComponent(vendor.slug)}/admin/login`, {
          replace: true,
          state: { notice: 'Your admin session expired. Please enter your 6-digit PIN.' },
        });
        return true;
      }
      return false;
    },
    [navigate, vendor.slug],
  );

  useEffect(() => {
    const controller = new AbortController();

    fetchAdminOrders(vendor.slug, statusFilter, controller.signal)
      .then((response) => {
        setOrders(response.orders);
        setStats(response.stats);
        setLoadedFilter(statusFilter);
        setLoadError(null);
        setHasLoadedOnce(true);
        setIsFetching(false);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (redirectIfAuthExpired(error)) {
          return;
        }
        setLoadError(error instanceof Error ? error.message : 'Unable to load orders.');
        setIsFetching(false);
      });

    return () => {
      controller.abort();
    };
  }, [vendor.slug, statusFilter, reloadTick, redirectIfAuthExpired]);

  const handleSelectFilter = useCallback(
    (nextFilter: OrderStatusFilter) => {
      if (nextFilter === statusFilter) {
        return;
      }
      setLoadError(null);
      setIsFetching(true);
      setStatusFilter(nextFilter);
    },
    [statusFilter],
  );

  const handleRefresh = useCallback(() => {
    setLoadError(null);
    setIsFetching(true);
    setReloadTick((tick) => tick + 1);
  }, []);

  const handleUpdateStatus = useCallback(
    async (order: Order, nextStatus: OrderStatus) => {
      setUpdatingOrderIds((prev) => new Set(prev).add(order.id));
      try {
        const { order: updatedOrder, stats: freshStats } = await updateAdminOrderStatus(
          vendor.slug,
          order.id,
          nextStatus,
        );

        if (freshStats) {
          setStats(freshStats);
        }
        setOrders((prev) => {
          if (statusFilter !== 'all' && updatedOrder.status !== statusFilter) {
            return prev.filter((item) => item.id !== updatedOrder.id);
          }
          return prev.map((item) => (item.id === updatedOrder.id ? updatedOrder : item));
        });

        showToast(`${updatedOrder.order_code} marked ${STATUS_LABELS[updatedOrder.status]}`);
      } catch (error: unknown) {
        if (redirectIfAuthExpired(error)) {
          return;
        }
        showToast(
          error instanceof Error ? error.message : 'Could not update order status.',
          'error',
        );
      } finally {
        setUpdatingOrderIds((prev) => {
          const next = new Set(prev);
          next.delete(order.id);
          return next;
        });
      }
    },
    [vendor.slug, statusFilter, showToast, redirectIfAuthExpired],
  );

  const visibleOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return orders;
    }

    return orders.filter((order) => {
      return (
        order.order_code.toLowerCase().includes(query) ||
        order.customer_name.toLowerCase().includes(query) ||
        order.customer_phone.toLowerCase().includes(query) ||
        order.delivery_zone.toLowerCase().includes(query)
      );
    });
  }, [orders, searchQuery]);

  const safeAccent = getSafeAccentColor(vendor.accent_color);
  const accentText = getContrastTextColor(safeAccent);

  if (!hasLoadedOnce && isFetching) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading orders">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <div className="h-6 w-28 animate-pulse rounded bg-stone-200" />
            <div className="h-3.5 w-44 animate-pulse rounded bg-stone-100" />
          </div>
          <div className="h-11 w-24 animate-pulse rounded-xl bg-stone-200/70" />
        </div>
        <div className="h-24 w-full animate-pulse rounded-2xl bg-white" />
        <div className="grid grid-cols-2 gap-2.5">
          <div className="h-[72px] animate-pulse rounded-2xl bg-white" />
          <div className="h-[72px] animate-pulse rounded-2xl bg-white" />
        </div>
        <div className="h-11 w-full animate-pulse rounded-xl bg-stone-200/70" />
        {[0, 1, 2].map((row) => (
          <div key={row} className="h-44 w-full animate-pulse rounded-2xl bg-white" />
        ))}
      </div>
    );
  }

  if (!hasLoadedOnce && loadError) {
    return (
      <section className="surface-card-elevated rounded-3xl p-6 text-center">
        <h1 className="font-display text-lg font-extrabold text-stone-950">
          Couldn&apos;t load orders
        </h1>
        <p className="mt-1.5 text-sm text-stone-600">{loadError}</p>
        <button
          id="admin-orders-retry"
          type="button"
          onClick={handleRefresh}
          className="focus-ring mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-stone-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
        >
          Try Again
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-extrabold tracking-[-0.02em] text-stone-950">
            Orders
          </h1>
          <p className="mt-0.5 text-xs font-medium text-stone-600">
            Lagos (WAT) daily revenue &amp; live WhatsApp order log
          </p>
        </div>

        <button
          id="admin-orders-refresh"
          type="button"
          disabled={isFetching}
          onClick={handleRefresh}
          className="focus-ring inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 shadow-(--shadow-card) transition-colors hover:border-stone-300 hover:bg-stone-100 hover:text-stone-950 disabled:opacity-60"
        >
          <svg
            className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path
              d="M16.25 10a6.25 6.25 0 1 1-1.6-4.18M16.25 4v3.25H13"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>{isFetching ? 'Syncing' : 'Refresh'}</span>
        </button>
      </div>

      <OrdersStatsStrip
        stats={stats}
        activeFilter={statusFilter}
        onSelectPending={() =>
          handleSelectFilter(statusFilter === 'pending' ? 'all' : 'pending')
        }
      />

      <section aria-label="Search and filter orders" className="space-y-2.5">
        <div className="relative">
          <svg
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <circle cx="9" cy="9" r="5.75" />
            <path d="M13.5 13.5 17 17" strokeLinecap="round" />
          </svg>

          <input
            id="admin-orders-search"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search code, name, or phone..."
            aria-label="Search orders"
            className="input-field h-11 w-full pr-11 pl-10 text-base text-stone-900 sm:text-sm"
          />

          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="focus-ring absolute top-0 right-0 flex h-11 w-11 items-center justify-center rounded-xl text-stone-500 transition-colors hover:text-stone-800"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M6 6l8 8M14 6l-8 8" strokeLinecap="round" />
              </svg>
            </button>
          ) : null}
        </div>

        <div
          role="tablist"
          aria-label="Order status filter"
          className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5"
        >
          {STATUS_FILTERS.map((item) => {
            const active = statusFilter === item.value;
            return (
              <button
                key={item.value}
                id={`admin-orders-filter-${item.value}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectFilter(item.value)}
                style={
                  active
                    ? { backgroundColor: safeAccent, color: accentText, borderColor: safeAccent }
                    : undefined
                }
                className={`focus-ring inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'shadow-xs ring-1 ring-inset ring-black/8'
                    : 'border-stone-200 bg-white text-stone-700 shadow-[0_1px_2px_rgb(12_10_9/0.02)] hover:border-stone-300 hover:bg-stone-100/60 hover:text-stone-950'
                }`}
              >
                <span>{item.label}</span>
                {item.value === 'pending' && stats.pendingCount > 0 ? (
                  <span
                    className={`font-price rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-white/20 text-current' : 'bg-amber-100 text-amber-950'
                    }`}
                  >
                    {stats.pendingCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      {loadError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={handleRefresh}
            className="focus-ring inline-flex min-h-11 shrink-0 items-center rounded-lg px-2.5 font-bold underline"
          >
            Retry
          </button>
        </div>
      ) : null}

      {loadedFilter !== statusFilter && loadError ? (
        <section className="surface-card px-5 py-10 text-center">
          <h2 className="font-display text-base font-bold text-stone-900">
            Couldn&apos;t load {statusFilter === 'all' ? 'orders' : `${statusFilter} orders`}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
            Check your connection and tap Retry to view this tab.
          </p>
          <button
            type="button"
            onClick={handleRefresh}
            className="focus-ring mt-4 inline-flex min-h-11 items-center rounded-xl bg-stone-900 px-5 text-xs font-semibold text-white transition-colors hover:bg-stone-800"
          >
            Retry
          </button>
        </section>
      ) : visibleOrders.length === 0 ? (
        <section className="surface-card px-5 py-12 text-center">
          <h2 className="font-display text-base font-bold text-stone-900">
            {searchQuery.trim()
              ? 'No matching orders'
              : statusFilter === 'all'
                ? 'No orders yet'
                : `No ${statusFilter} orders`}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
            {searchQuery.trim()
              ? 'Try another order code, customer name, or phone number.'
              : statusFilter === 'all'
                ? `Orders submitted from /${vendor.slug} will appear here automatically.`
                : 'Switch back to All to view your full order history.'}
          </p>
          {searchQuery.trim() || statusFilter !== 'all' ? (
            <button
              id="admin-orders-reset-filter"
              type="button"
              onClick={() => {
                setSearchQuery('');
                if (statusFilter !== 'all') {
                  handleSelectFilter('all');
                }
              }}
              className="focus-ring mt-4 inline-flex min-h-11 items-center rounded-xl bg-stone-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-stone-800"
            >
              Show All Orders
            </button>
          ) : null}
        </section>
      ) : (
        <div className={`space-y-3 transition-opacity ${isFetching ? 'opacity-65' : ''}`}>
          {visibleOrders.map((order) => (
            <AdminOrderCard
              key={order.id}
              order={order}
              vendor={vendor}
              isUpdating={updatingOrderIds.has(order.id)}
              onUpdateStatus={handleUpdateStatus}
              onNotify={showToast}
            />
          ))}
        </div>
      )}

      {toast ? (
        <div
          role="status"
          className="animate-sheet-up fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl px-4 py-1.5 text-xs font-semibold shadow-lg"
          style={{
            backgroundColor: toast.tone === 'error' ? '#9f1239' : '#1c1917',
            color: '#ffffff',
          }}
        >
          <span className="min-w-0 flex-1 py-1.5">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="focus-ring inline-flex min-h-11 shrink-0 items-center rounded-xl px-3 text-xs font-bold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
          >
            OK
          </button>
        </div>
      ) : null}
    </div>
  );
}
