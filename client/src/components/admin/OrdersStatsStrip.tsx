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
    <section aria-label="Today's order summary" className="grid grid-cols-3 gap-2">
      <div className="flex min-h-[76px] flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <p className="text-[11px] font-semibold text-stone-500">Orders Today</p>
        <p
          id="stats-orders-today"
          className="font-price mt-1 text-xl leading-none font-extrabold tracking-tight text-stone-950"
        >
          {stats.ordersToday}
        </p>
      </div>

      <button
        id="stats-pending-button"
        type="button"
        onClick={onSelectPending}
        aria-pressed={isPendingActive}
        className={`flex min-h-[76px] flex-col justify-between rounded-2xl border p-3 text-left transition-all active:scale-[0.985] ${
          isPendingActive
            ? 'border-amber-500 bg-amber-50 ring-1 ring-amber-500'
            : hasPending
              ? 'border-amber-200 bg-amber-50/70 hover:border-amber-300'
              : 'border-stone-200/90 bg-white hover:border-stone-300'
        }`}
      >
        <p
          className={`text-[11px] font-semibold ${
            hasPending || isPendingActive ? 'text-amber-900' : 'text-stone-500'
          }`}
        >
          Pending
        </p>
        <p
          id="stats-pending-count"
          className={`font-price mt-1 text-xl leading-none font-extrabold tracking-tight ${
            hasPending ? 'text-amber-950' : 'text-stone-950'
          }`}
        >
          {stats.pendingCount}
        </p>
      </button>

      <div className="flex min-h-[76px] flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <p className="text-[11px] font-semibold text-stone-500">Paid Today</p>
        <p
          id="stats-paid-today"
          className="font-price mt-1 truncate text-[15px] leading-tight font-extrabold tracking-tight text-emerald-800 sm:text-lg"
          title={formatNaira(stats.paidRevenueToday)}
        >
          {formatNaira(stats.paidRevenueToday)}
        </p>
      </div>
    </section>
  );
}
