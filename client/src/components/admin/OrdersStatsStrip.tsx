import { formatNaira } from '@shared/formatNaira';
import type { AdminOrdersStats, OrderStatusFilter } from '@shared/types';

interface OrdersStatsStripProps {
  stats: AdminOrdersStats;
  activeFilter: OrderStatusFilter;
  onSelectPending: () => void;
}

export function OrdersStatsStrip({
  stats,
  activeFilter,
  onSelectPending,
}: OrdersStatsStripProps) {
  const hasPending = stats.pendingCount > 0;
  const isPendingActive = activeFilter === 'pending';

  return (
    <section aria-label="Today's order summary" className="space-y-2.5">
      <div className="surface-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-600">
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full bg-emerald-600 ring-2 ring-emerald-500/20"
                aria-hidden="true"
              />
              <span>Today&apos;s Paid Revenue</span>
            </p>
            <p
              id="stats-paid-today"
              className="font-price mt-1.5 text-2xl leading-tight font-extrabold tracking-[-0.025em] text-stone-950"
            >
              {formatNaira(stats.paidRevenueToday)}
            </p>
          </div>

          <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-600/20 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-emerald-900">
            WAT · Today
          </span>
        </div>

        <p className="mt-1.5 text-[11px] font-medium text-stone-500">
          Paid &amp; delivered orders logged since 12:00 AM Lagos time
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="surface-card flex min-h-[72px] flex-col justify-between p-3.5">
          <p className="text-xs font-semibold text-stone-600">Orders Today</p>
          <p
            id="stats-orders-today"
            className="font-price mt-1.5 text-xl leading-none font-extrabold tracking-[-0.02em] text-stone-950"
          >
            {stats.ordersToday}
          </p>
        </div>

        <button
          id="stats-pending-button"
          type="button"
          onClick={onSelectPending}
          aria-pressed={isPendingActive}
          className={`focus-ring flex min-h-[72px] flex-col justify-between rounded-2xl border p-3.5 text-left transition-colors active:scale-[0.99] ${
            isPendingActive
              ? 'border-amber-600 bg-amber-50 shadow-[inset_0_0_0_1px_#d97706]'
              : hasPending
                ? 'border-amber-300/90 bg-amber-50/75 shadow-(--shadow-card) hover:border-amber-400'
                : 'border-stone-200/95 bg-white shadow-(--shadow-card) hover:border-stone-300'
          }`}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span
              className={`text-xs font-semibold ${
                hasPending || isPendingActive ? 'text-amber-950' : 'text-stone-600'
              }`}
            >
              Pending
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                isPendingActive
                  ? 'bg-amber-200/80 text-amber-950'
                  : hasPending
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-stone-100 text-stone-500'
              }`}
            >
              {isPendingActive ? 'Filtered' : 'Filter'}
            </span>
          </div>

          <p
            id="stats-pending-count"
            className={`font-price mt-1.5 text-xl leading-none font-extrabold tracking-[-0.02em] ${
              hasPending || isPendingActive ? 'text-amber-950' : 'text-stone-950'
            }`}
          >
            {stats.pendingCount}
          </p>
        </button>
      </div>
    </section>
  );
}
