import { getContrastTextColor, getSafeAccentColor } from '../../lib/theme';

interface StorefrontFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  categories: string[];
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  inStockOnly: boolean;
  onToggleInStockOnly: () => void;
  accentColor: string;
}

export function StorefrontFilters({
  searchQuery,
  onSearchChange,
  categories,
  selectedCategory,
  onCategoryChange,
  inStockOnly,
  onToggleInStockOnly,
  accentColor,
}: StorefrontFiltersProps) {
  const safeAccent = getSafeAccentColor(accentColor);
  const accentText = getContrastTextColor(safeAccent);

  return (
    <section
      aria-label="Search and filter products"
      className="sticky top-0 z-20 border-b border-stone-200/85 bg-stone-50/95 backdrop-blur-md"
    >
      <div className="mx-auto max-w-2xl space-y-2.5 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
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
              id="storefront-search-input"
              type="search"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className={`input-field h-11 w-full pl-10 text-base text-stone-900 sm:text-sm ${
                searchQuery ? 'pr-11' : 'pr-3'
              }`}
            />

            {searchQuery ? (
              <button
                id="storefront-search-clear"
                type="button"
                onClick={() => onSearchChange('')}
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

          <button
            id="storefront-instock-toggle"
            type="button"
            aria-pressed={inStockOnly}
            onClick={onToggleInStockOnly}
            className={`focus-ring inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors active:scale-[0.985] ${
              inStockOnly
                ? 'border-emerald-600/35 bg-emerald-50 text-emerald-900 shadow-[0_1px_2px_rgb(5_150_105/0.1)]'
                : 'border-stone-200 bg-white text-stone-700 shadow-[0_1px_2px_rgb(12_10_9/0.025)] hover:border-stone-300 hover:text-stone-950'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                inStockOnly ? 'bg-emerald-600' : 'bg-stone-300'
              }`}
              aria-hidden="true"
            />
            In Stock
          </button>
        </div>

        {categories.length > 0 ? (
          <div
            role="tablist"
            aria-label="Product categories"
            className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5"
          >
            {['All', ...categories].map((category, index) => {
              const isActive = selectedCategory === category;
              const pillId = `category-pill-${index}-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

              return (
                <button
                  key={category}
                  id={pillId}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onCategoryChange(category)}
                  style={
                    isActive
                      ? { backgroundColor: safeAccent, color: accentText, borderColor: safeAccent }
                      : undefined
                  }
                  className={`focus-ring inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-[13px] font-semibold whitespace-nowrap transition-colors active:scale-[0.985] ${
                    isActive
                      ? 'shadow-xs ring-1 ring-inset ring-black/8'
                      : 'border-stone-200 bg-white text-stone-700 shadow-[0_1px_2px_rgb(12_10_9/0.02)] hover:border-stone-300 hover:bg-stone-100/60 hover:text-stone-950'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}
