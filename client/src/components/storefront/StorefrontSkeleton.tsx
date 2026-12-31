const SKELETON_CARDS = [0, 1, 2, 3, 4, 5] as const;

export function StorefrontSkeleton() {
  return (
    <div className="min-h-dvh bg-stone-50" aria-busy="true" aria-label="Loading storefront">
      <div className="border-b border-stone-200/85 bg-white">
        <div className="h-[3px] w-full bg-stone-200" />
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 animate-pulse rounded-xl bg-stone-200" />
            <div className="space-y-2">
              <div className="h-4 w-36 animate-pulse rounded bg-stone-200" />
              <div className="h-3 w-24 animate-pulse rounded bg-stone-100" />
            </div>
          </div>
          <div className="h-11 w-20 animate-pulse rounded-xl bg-stone-100" />
        </div>
      </div>

      <div className="border-b border-stone-200/80 bg-stone-50">
        <div className="mx-auto max-w-2xl space-y-2.5 px-4 py-3">
          <div className="flex gap-2">
            <div className="h-11 flex-1 animate-pulse rounded-xl bg-stone-200/75" />
            <div className="h-11 w-24 animate-pulse rounded-xl bg-stone-200/75" />
          </div>
          <div className="flex gap-2 overflow-hidden">
            <div className="h-11 w-16 shrink-0 animate-pulse rounded-full bg-stone-200" />
            <div className="h-11 w-28 shrink-0 animate-pulse rounded-full bg-stone-200/70" />
            <div className="h-11 w-24 shrink-0 animate-pulse rounded-full bg-stone-200/70" />
            <div className="h-11 w-20 shrink-0 animate-pulse rounded-full bg-stone-200/70" />
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-2xl px-4 py-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {SKELETON_CARDS.map((card) => (
            <div
              key={card}
              className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white"
            >
              <div className="aspect-square w-full animate-pulse bg-stone-200/75" />
              <div className="space-y-2 p-3">
                <div className="h-2.5 w-16 animate-pulse rounded bg-stone-100" />
                <div className="h-4 w-full animate-pulse rounded bg-stone-200/80" />
                <div className="h-4 w-20 animate-pulse rounded bg-stone-200" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
