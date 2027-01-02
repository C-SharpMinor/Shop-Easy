import { formatNaira } from '@shared/formatNaira';
import type { CreateProductRequest, Product } from '@shared/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { AdminProductRow } from '../../components/admin/AdminProductRow';
import { ProductFormSheet } from '../../components/admin/ProductFormSheet';
import {
  ApiError,
  createAdminProduct,
  deleteAdminProduct,
  fetchAdminProducts,
  updateAdminProduct,
} from '../../lib/api';
import { getContrastTextColor, getSafeAccentColor } from '../../lib/theme';
import { useAdminContext } from './adminContext';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready' };

type StockFilter = 'all' | 'in_stock' | 'out_of_stock';

interface ToastAction {
  label: string;
  onAction: () => void;
}

interface ToastMessage {
  text: string;
  tone: 'success' | 'error';
  action?: ToastAction;
}

function sortProducts(list: Product[]): Product[] {
  return [...list].sort((a, b) => {
    if (a.sort_order !== b.sort_order) {
      return a.sort_order - b.sort_order;
    }
    return a.created_at.localeCompare(b.created_at);
  });
}

export function AdminProductsPage() {
  const { vendor } = useAdminContext();
  const navigate = useNavigate();

  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [products, setProducts] = useState<Product[]>([]);
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const [pinnedToggledIds, setPinnedToggledIds] = useState<Set<string>>(() => new Set());
  const [formModalState, setFormModalState] = useState<
    { open: false } | { open: true; product: Product | null }
  >({ open: false });

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (text: string, tone: 'success' | 'error' = 'success', action?: ToastAction) => {
      setToast({ text, tone, action });
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      const durationMs = tone === 'error' ? 5500 : action ? 4800 : 2800;
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, durationMs);
    },
    [],
  );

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

    fetchAdminProducts(vendor.slug, controller.signal)
      .then(({ products: loaded }) => {
        setProducts(sortProducts(loaded));
        setLoadState({ status: 'ready' });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (redirectIfAuthExpired(error)) {
          return;
        }
        const message = error instanceof Error ? error.message : 'Unable to load products.';
        setLoadState({ status: 'error', message });
      });

    return () => {
      controller.abort();
    };
  }, [vendor.slug, reloadTick, redirectIfAuthExpired]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const product of products) {
      const label = product.category.trim();
      if (label) {
        unique.add(label);
      }
    }
    return Array.from(unique);
  }, [products]);

  const inStockCount = useMemo(
    () => products.reduce((sum, item) => sum + (item.in_stock ? 1 : 0), 0),
    [products],
  );
  const outOfStockCount = products.length - inStockCount;

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      const isPinned = pinnedToggledIds.has(product.id);
      if (!isPinned) {
        if (stockFilter === 'in_stock' && !product.in_stock) {
          return false;
        }
        if (stockFilter === 'out_of_stock' && product.in_stock) {
          return false;
        }
      }
      if (categoryFilter !== 'All' && product.category.trim() !== categoryFilter) {
        return false;
      }
      if (query) {
        return (
          product.name.toLowerCase().includes(query) ||
          product.category.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [products, searchQuery, stockFilter, categoryFilter, pinnedToggledIds]);

  const nextDefaultSortOrder = useMemo(() => {
    if (products.length === 0) {
      return 1;
    }
    return Math.max(...products.map((item) => item.sort_order)) + 1;
  }, [products]);

  const applyStockMutation = useCallback(
    async (product: Product, nextInStock: boolean, undoAction?: ToastAction) => {
      setTogglingIds((prev) => new Set(prev).add(product.id));
      setPinnedToggledIds((prev) => new Set(prev).add(product.id));
      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? { ...item, in_stock: nextInStock } : item)),
      );

      try {
        const { product: updated } = await updateAdminProduct(vendor.slug, product.id, {
          in_stock: nextInStock,
        });
        setProducts((prev) =>
          sortProducts(prev.map((item) => (item.id === updated.id ? updated : item))),
        );
        showToast(
          nextInStock
            ? `${updated.name} is back in stock`
            : `${updated.name} marked out of stock`,
          'success',
          undoAction,
        );
      } catch (error: unknown) {
        if (error instanceof ApiError && error.status === 404) {
          setProducts((prev) => prev.filter((item) => item.id !== product.id));
          showToast(`${product.name} was already deleted.`, 'error');
          return;
        }
        // Roll back optimistic state on error
        setProducts((prev) =>
          prev.map((item) =>
            item.id === product.id ? { ...item, in_stock: product.in_stock } : item,
          ),
        );
        if (redirectIfAuthExpired(error)) {
          return;
        }
        showToast(
          error instanceof Error ? error.message : 'Could not update stock status.',
          'error',
        );
      } finally {
        setTogglingIds((prev) => {
          const next = new Set(prev);
          next.delete(product.id);
          return next;
        });
      }
    },
    [vendor.slug, showToast, redirectIfAuthExpired],
  );

  const handleToggleStock = useCallback(
    async (product: Product) => {
      const previousInStock = product.in_stock;
      const nextInStock = !previousInStock;
      await applyStockMutation(product, nextInStock, {
        label: 'Undo',
        onAction: () => {
          void applyStockMutation({ ...product, in_stock: nextInStock }, previousInStock);
        },
      });
    },
    [applyStockMutation],
  );

  const handleSavePrice = useCallback(
    async (product: Product, nextPriceNgn: number) => {
      try {
        const { product: updated } = await updateAdminProduct(vendor.slug, product.id, {
          price_ngn: nextPriceNgn,
        });
        setProducts((prev) =>
          sortProducts(prev.map((item) => (item.id === updated.id ? updated : item))),
        );
        showToast(`Updated ${updated.name} to ${formatNaira(updated.price_ngn)}`);
      } catch (error: unknown) {
        if (error instanceof ApiError && error.status === 404) {
          setProducts((prev) => prev.filter((item) => item.id !== product.id));
          showToast(`${product.name} was already deleted.`, 'error');
          return;
        }
        if (redirectIfAuthExpired(error)) {
          return;
        }
        throw error;
      }
    },
    [vendor.slug, showToast, redirectIfAuthExpired],
  );

  const handleSaveProductForm = useCallback(
    async (payload: CreateProductRequest, editingProductId: string | null) => {
      try {
        if (editingProductId) {
          const { product: updated } = await updateAdminProduct(
            vendor.slug,
            editingProductId,
            payload,
          );
          setProducts((prev) =>
            sortProducts(prev.map((item) => (item.id === updated.id ? updated : item))),
          );
          showToast(`Saved changes to ${updated.name}`);
        } else {
          const { product: created } = await createAdminProduct(vendor.slug, payload);
          setProducts((prev) => sortProducts([...prev, created]));
          showToast(`Added ${created.name}`);
        }
      } catch (error: unknown) {
        if (editingProductId && error instanceof ApiError && error.status === 404) {
          setProducts((prev) => prev.filter((item) => item.id !== editingProductId));
          setFormModalState({ open: false });
          showToast('This product was already deleted.', 'error');
          return;
        }
        if (redirectIfAuthExpired(error)) {
          return;
        }
        throw error;
      }
    },
    [vendor.slug, showToast, redirectIfAuthExpired],
  );

  const handleDeleteProduct = useCallback(
    async (product: Product) => {
      setDeletingIds((prev) => new Set(prev).add(product.id));
      try {
        await deleteAdminProduct(vendor.slug, product.id);
        setProducts((prev) => prev.filter((item) => item.id !== product.id));
        showToast(`Deleted ${product.name}`);
      } catch (error: unknown) {
        if (error instanceof ApiError && error.status === 404) {
          setProducts((prev) => prev.filter((item) => item.id !== product.id));
          showToast(`${product.name} was already deleted.`, 'error');
          return;
        }
        if (redirectIfAuthExpired(error)) {
          return;
        }
        showToast(error instanceof Error ? error.message : 'Could not delete product.', 'error');
      } finally {
        setDeletingIds((prev) => {
          const next = new Set(prev);
          next.delete(product.id);
          return next;
        });
      }
    },
    [vendor.slug, showToast, redirectIfAuthExpired],
  );

  const safeAccent = getSafeAccentColor(vendor.accent_color);
  const accentText = getContrastTextColor(safeAccent);

  const hasFilters = Boolean(
    searchQuery.trim() || stockFilter !== 'all' || categoryFilter !== 'All',
  );

  if (loadState.status === 'loading') {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading products">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <div className="h-6 w-36 animate-pulse rounded bg-stone-200" />
            <div className="h-3.5 w-28 animate-pulse rounded bg-stone-100" />
          </div>
          <div className="h-11 w-32 animate-pulse rounded-xl bg-stone-200" />
        </div>
        <div className="h-11 w-full animate-pulse rounded-xl bg-stone-200/70" />
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="h-32 w-full animate-pulse rounded-2xl bg-white" />
        ))}
      </div>
    );
  }

  if (loadState.status === 'error') {
    return (
      <section className="surface-card-elevated rounded-3xl p-6 text-center">
        <h1 className="font-display text-lg font-extrabold text-stone-950">
          Couldn&apos;t load products
        </h1>
        <p className="mt-1.5 text-sm text-stone-600">{loadState.message}</p>
        <button
          id="admin-products-retry"
          type="button"
          onClick={() => {
            setLoadState({ status: 'loading' });
            setReloadTick((tick) => tick + 1);
          }}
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
            Price Sheet
          </h1>
          <p className="font-price mt-0.5 text-xs font-medium text-stone-600">
            <span className="whitespace-nowrap">
              {products.length} {products.length === 1 ? 'item' : 'items'}
            </span>{' '}
            · <span className="whitespace-nowrap">{inStockCount} in stock</span>
            {outOfStockCount > 0 ? (
              <>
                {' '}
                · <span className="whitespace-nowrap">{outOfStockCount} out</span>
              </>
            ) : null}
          </p>
        </div>

        <button
          id="admin-add-product-button"
          type="button"
          onClick={() => setFormModalState({ open: true, product: null })}
          style={{ backgroundColor: safeAccent, color: accentText }}
          className="focus-ring inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold shadow-xs ring-1 ring-inset ring-black/8 transition-opacity hover:opacity-95 active:scale-[0.985]"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            aria-hidden="true"
          >
            <path d="M10 4.5v11M4.5 10h11" strokeLinecap="round" />
          </svg>
          <span>Add Product</span>
        </button>
      </div>

      {products.length > 0 ? (
        <section aria-label="Filter price sheet" className="space-y-2.5">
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
              id="admin-products-search"
              type="search"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setPinnedToggledIds(new Set());
              }}
              placeholder="Search your products..."
              aria-label="Search products"
              className={`input-field h-11 w-full pl-10 text-base text-stone-900 sm:text-sm ${
                searchQuery ? 'pr-11' : 'pr-3.5'
              }`}
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setPinnedToggledIds(new Set());
                }}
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

          {/* Row 1: Full-width 3-segment Stock Filter (never clips at 375px, composes with Category) */}
          <div
            role="group"
            aria-label="Filter by stock status"
            className="grid grid-cols-3 gap-1.5 rounded-2xl border border-stone-200/90 bg-stone-100/85 p-1"
          >
            {(
              [
                { value: 'all', label: `All (${products.length})` },
                { value: 'in_stock', label: `In Stock (${inStockCount})` },
                { value: 'out_of_stock', label: `Out (${outOfStockCount})` },
              ] as const
            ).map((option) => {
              const active = stockFilter === option.value;
              return (
                <button
                  key={option.value}
                  id={`admin-stock-filter-${option.value}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setStockFilter(option.value);
                    setPinnedToggledIds(new Set());
                  }}
                  style={
                    active
                      ? { backgroundColor: safeAccent, color: accentText }
                      : undefined
                  }
                  className={`font-price focus-ring inline-flex min-h-11 items-center justify-center rounded-xl px-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'shadow-xs ring-1 ring-inset ring-black/8'
                      : 'text-stone-700 hover:bg-white/70 hover:text-stone-950'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Row 2: Dedicated Scrollable Category Strip (with right fade cue) */}
          {categories.length > 0 ? (
            <div className="relative -mx-4">
              <div
                role="group"
                aria-label="Filter by category"
                className="no-scrollbar flex items-center gap-2 overflow-x-auto px-4 pr-10 pb-0.5"
              >
                <button
                  id="admin-category-filter-all"
                  type="button"
                  aria-pressed={categoryFilter === 'All'}
                  onClick={(event) => {
                    setCategoryFilter('All');
                    setPinnedToggledIds(new Set());
                    event.currentTarget.scrollIntoView({
                      behavior: 'smooth',
                      block: 'nearest',
                      inline: 'center',
                    });
                  }}
                  className={`focus-ring inline-flex min-h-11 shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    categoryFilter === 'All'
                      ? 'border-stone-900 bg-stone-900 text-white shadow-xs'
                      : 'border-stone-200 bg-white text-stone-700 shadow-[0_1px_2px_rgb(12_10_9/0.02)] hover:border-stone-300 hover:bg-stone-100/60 hover:text-stone-950'
                  }`}
                >
                  All Categories
                </button>

                {categories.map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={(event) => {
                        setCategoryFilter(active ? 'All' : cat);
                        setPinnedToggledIds(new Set());
                        event.currentTarget.scrollIntoView({
                          behavior: 'smooth',
                          block: 'nearest',
                          inline: 'center',
                        });
                      }}
                      className={`focus-ring inline-flex min-h-11 shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                        active
                          ? 'border-stone-900 bg-stone-900 text-white shadow-xs'
                          : 'border-stone-200 bg-white text-stone-700 shadow-[0_1px_2px_rgb(12_10_9/0.02)] hover:border-stone-300 hover:bg-stone-100/60 hover:text-stone-950'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-stone-50 to-transparent"
              />
            </div>
          ) : null}
        </section>
      ) : null}

      {products.length === 0 ? (
        <section className="surface-card px-5 py-12 text-center">
          <h2 className="font-display text-lg font-bold text-stone-900">No products yet</h2>
          <p className="mt-1.5 text-sm text-stone-600">
            Add your first product to publish a live Naira price sheet for your buyers.
          </p>
          <button
            type="button"
            onClick={() => setFormModalState({ open: true, product: null })}
            style={{ backgroundColor: safeAccent, color: accentText }}
            className="focus-ring mt-5 inline-flex min-h-12 items-center justify-center rounded-xl px-5 text-sm font-bold shadow-xs ring-1 ring-inset ring-black/8"
          >
            + Add First Product
          </button>
        </section>
      ) : filteredProducts.length === 0 ? (
        <section className="surface-card px-5 py-10 text-center">
          <h2 className="font-display text-base font-bold text-stone-900">No matching products</h2>
          <p className="mt-1 text-xs text-stone-600">
            Clear your search or filter to see all {products.length} items.
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStockFilter('all');
                setCategoryFilter('All');
                setPinnedToggledIds(new Set());
              }}
              className="focus-ring mt-4 inline-flex min-h-11 items-center rounded-xl bg-stone-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-stone-800"
            >
              Reset filters
            </button>
          ) : null}
        </section>
      ) : (
        <div className="space-y-3">
          {filteredProducts.map((product) => (
            <AdminProductRow
              key={product.id}
              product={product}
              isTogglingStock={togglingIds.has(product.id)}
              isDeleting={deletingIds.has(product.id)}
              onToggleStock={(item) => {
                void handleToggleStock(item);
              }}
              onSavePrice={handleSavePrice}
              onEdit={(item) => setFormModalState({ open: true, product: item })}
            />
          ))}
        </div>
      )}

      {formModalState.open ? (
        <ProductFormSheet
          key={formModalState.product?.id ?? 'new-product'}
          slug={vendor.slug}
          accentColor={vendor.accent_color}
          product={formModalState.product}
          existingCategories={categories}
          defaultSortOrder={nextDefaultSortOrder}
          isDeleting={Boolean(
            formModalState.product && deletingIds.has(formModalState.product.id),
          )}
          onSave={handleSaveProductForm}
          onDelete={handleDeleteProduct}
          onAuthExpired={redirectIfAuthExpired}
          onClose={() => setFormModalState({ open: false })}
        />
      ) : null}

      {toast ? (
        <div
          role="status"
          className="animate-fade-in fixed inset-x-4 top-[4.25rem] z-40 mx-auto flex max-w-md items-center justify-between gap-2 rounded-2xl px-4 py-1.5 text-xs font-semibold shadow-lg"
          style={{
            backgroundColor: toast.tone === 'error' ? '#9f1239' : '#1c1917',
            color: '#ffffff',
          }}
        >
          <span className="min-w-0 flex-1 py-1.5">{toast.text}</span>
          <div className="flex shrink-0 items-center gap-1">
            {toast.action ? (
              <button
                type="button"
                onClick={() => {
                  const fn = toast.action?.onAction;
                  setToast(null);
                  fn?.();
                }}
                className="focus-ring inline-flex min-h-11 items-center rounded-xl bg-white/15 px-3 text-xs font-bold text-white transition-colors hover:bg-white/25"
              >
                {toast.action.label}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setToast(null)}
              className="focus-ring inline-flex min-h-11 items-center rounded-xl px-2.5 text-xs font-bold text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              OK
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
