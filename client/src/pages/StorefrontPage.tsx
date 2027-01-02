import { formatNaira } from '@shared/formatNaira';
import type { CreateOrderRequest, Product, StoreResponse } from '@shared/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { CheckoutDrawer, type ResolvedCartItem } from '../components/storefront/CheckoutDrawer';
import { ProductCard } from '../components/storefront/ProductCard';
import { ProductQuickViewSheet } from '../components/storefront/ProductQuickViewSheet';
import { StickyCartBar } from '../components/storefront/StickyCartBar';
import { StorefrontFilters } from '../components/storefront/StorefrontFilters';
import { StorefrontHeader } from '../components/storefront/StorefrontHeader';
import { StorefrontSkeleton } from '../components/storefront/StorefrontSkeleton';
import { ApiError, createOrder, fetchStore } from '../lib/api';
import {
  loadBuyerProfile,
  loadSlugCart,
  reconcileCartWithProducts,
  saveBuyerProfile,
  saveSlugCart,
  type StoredBuyerProfile,
  type StoredCartItem,
  upsertCartItem,
} from '../lib/cartStorage';
import {
  saveLastOrderConfirmation,
  type StoredOrderConfirmation,
} from '../lib/orderConfirmationStorage';

type LoadState =
  | { status: 'loading' }
  | { status: 'not_found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; store: StoreResponse };

const DEFAULT_TITLE = 'ShopEasy — Live WhatsApp Price Sheets';

interface StorefrontViewProps {
  slug?: string;
}

function StorefrontView({ slug }: StorefrontViewProps) {
  const navigate = useNavigate();

  const [loadState, setLoadState] = useState<LoadState>(() =>
    slug ? { status: 'loading' } : { status: 'not_found' },
  );
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [storedCart, setStoredCart] = useState<StoredCartItem[]>(() =>
    slug ? loadSlugCart(slug) : [],
  );
  const [removedNoticeCount, setRemovedNoticeCount] = useState(0);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedZoneLabel, setSelectedZoneLabel] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [buyerProfile, setBuyerProfile] = useState<StoredBuyerProfile>(() => loadBuyerProfile());
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [submitOrderError, setSubmitOrderError] = useState<string | null>(null);
  const isSubmittingOrderRef = useRef(false);

  useEffect(() => {
    if (!slug) {
      return;
    }

    const controller = new AbortController();

    fetchStore(slug, controller.signal)
      .then((store) => {
        setLoadState({ status: 'ready', store });

        const savedCart = loadSlugCart(slug);
        const { validItems, removedCount } = reconcileCartWithProducts(savedCart, store.products);
        if (removedCount > 0) {
          saveSlugCart(slug, validItems);
          setRemovedNoticeCount(removedCount);
        }
        setStoredCart(validItems);

        setSelectedZoneLabel((currentZone) => {
          if (
            currentZone &&
            store.vendor.delivery_zones.some((zone) => zone.label === currentZone)
          ) {
            return currentZone;
          }
          return '';
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
          setLoadState({ status: 'not_found' });
          return;
        }
        const message =
          error instanceof Error ? error.message : 'Unable to load this storefront right now.';
        setLoadState({ status: 'error', message });
      });

    return () => {
      controller.abort();
    };
  }, [slug, reloadTick]);

  useEffect(() => {
    if (loadState.status === 'ready') {
      document.title = `${loadState.store.vendor.name} — Live Price Sheet | ShopEasy`;
    } else if (loadState.status === 'not_found') {
      document.title = 'Store Not Found | ShopEasy';
    } else {
      document.title = DEFAULT_TITLE;
    }

    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [loadState]);

  const products = useMemo(
    () => (loadState.status === 'ready' ? loadState.store.products : []),
    [loadState],
  );

  const productsById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  const resolvedCartItems = useMemo<ResolvedCartItem[]>(() => {
    const resolved: ResolvedCartItem[] = [];
    for (const item of storedCart) {
      const product = productsById.get(item.productId);
      if (product && product.in_stock) {
        resolved.push({ product, qty: item.qty });
      }
    }
    return resolved;
  }, [storedCart, productsById]);

  const cartQtyById = useMemo(
    () => new Map(resolvedCartItems.map((entry) => [entry.product.id, entry.qty])),
    [resolvedCartItems],
  );

  const totalCartItems = useMemo(
    () => resolvedCartItems.reduce((sum, entry) => sum + entry.qty, 0),
    [resolvedCartItems],
  );

  const cartSubtotal = useMemo(
    () => resolvedCartItems.reduce((sum, entry) => sum + entry.product.price_ngn * entry.qty, 0),
    [resolvedCartItems],
  );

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
    () => products.reduce((count, item) => count + (item.in_stock ? 1 : 0), 0),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      if (selectedCategory !== 'All' && product.category.trim() !== selectedCategory) {
        return false;
      }
      if (inStockOnly && !product.in_stock) {
        return false;
      }
      if (normalizedQuery) {
        const nameMatch = product.name.toLowerCase().includes(normalizedQuery);
        const categoryMatch = product.category.toLowerCase().includes(normalizedQuery);
        return nameMatch || categoryMatch;
      }
      return true;
    });
  }, [products, searchQuery, selectedCategory, inStockOnly]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() || selectedCategory !== 'All' || inStockOnly,
  );

  const updateCart = useCallback(
    (updater: (prev: StoredCartItem[]) => StoredCartItem[]) => {
      setStoredCart((prev) => {
        const next = updater(prev);
        if (slug) {
          saveSlugCart(slug, next);
        }
        return next;
      });
    },
    [slug],
  );

  const handleAddToCart = useCallback(
    (productId: string) => {
      const product = productsById.get(productId);
      if (!product || !product.in_stock) {
        return;
      }
      updateCart((prev) => {
        const currentQty = prev.find((item) => item.productId === productId)?.qty ?? 0;
        return upsertCartItem(prev, productId, currentQty + 1);
      });
    },
    [productsById, updateCart],
  );

  const handleDecrementFromCart = useCallback(
    (productId: string) => {
      updateCart((prev) => {
        const currentQty = prev.find((item) => item.productId === productId)?.qty ?? 0;
        return upsertCartItem(prev, productId, currentQty - 1);
      });
    },
    [updateCart],
  );

  const handleClearCart = useCallback(() => {
    updateCart(() => []);
  }, [updateCart]);

  const handleBuyerProfileChange = useCallback((next: StoredBuyerProfile) => {
    setBuyerProfile(next);
    saveBuyerProfile(next);
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory('All');
    setInStockOnly(false);
  }, []);

  const handleRetry = useCallback(() => {
    setLoadState({ status: 'loading' });
    setReloadTick((tick) => tick + 1);
  }, []);

  const handleCloseQuickView = useCallback(() => {
    setSelectedProduct(null);
  }, []);

  const handleOpenCheckout = useCallback(() => {
    setSelectedProduct(null);
    setSubmitOrderError(null);
    setIsCheckoutOpen(true);
  }, []);

  const handleCloseCheckout = useCallback(() => {
    setIsCheckoutOpen(false);
    setSubmitOrderError(null);
  }, []);

  const handleClearSubmitError = useCallback(() => {
    setSubmitOrderError(null);
  }, []);

  const handleSubmitOrder = useCallback(
    async (payload: CreateOrderRequest) => {
      if (loadState.status !== 'ready' || isSubmittingOrderRef.current) {
        return;
      }

      isSubmittingOrderRef.current = true;
      const { vendor, products: previousProducts } = loadState.store;
      setIsSubmittingOrder(true);
      setSubmitOrderError(null);

      try {
        const response = await createOrder(vendor.slug, payload);
        const confirmation: StoredOrderConfirmation = {
          slug: vendor.slug,
          vendorName: vendor.name,
          accentColor: vendor.accent_color,
          bankDetails: vendor.bank_details,
          orderCode: response.orderCode,
          total: response.total,
          whatsappUrl: response.whatsappUrl,
          formattedSummary: response.formattedSummary,
        };

        saveLastOrderConfirmation(confirmation);
        saveSlugCart(vendor.slug, []);
        setStoredCart([]);
        setOrderNotes('');
        setIsCheckoutOpen(false);

        navigate(`/${encodeURIComponent(vendor.slug)}/order-sent`, {
          state: confirmation,
        });
      } catch (error: unknown) {
        const baseMessage =
          error instanceof Error
            ? error.message
            : 'Could not place your order right now. Please try again.';

        if (error instanceof ApiError && error.status === 409) {
          try {
            const freshStore = await fetchStore(vendor.slug);
            const prevById = new Map(previousProducts.map((item) => [item.id, item]));
            const freshById = new Map(freshStore.products.map((item) => [item.id, item]));
            const savedCart = loadSlugCart(vendor.slug);

            const conflictChanges: string[] = [];
            for (const cartEntry of savedCart) {
              const prevItem = prevById.get(cartEntry.productId);
              const freshItem = freshById.get(cartEntry.productId);
              if (!freshItem || !freshItem.in_stock) {
                conflictChanges.push(
                  `${freshItem?.name ?? prevItem?.name ?? 'An item'} is now out of stock and was removed`,
                );
              } else if (prevItem && freshItem.price_ngn !== prevItem.price_ngn) {
                conflictChanges.push(
                  `${freshItem.name} updated from ${formatNaira(prevItem.price_ngn)} to ${formatNaira(freshItem.price_ngn)}`,
                );
              }
            }

            const { validItems } = reconcileCartWithProducts(savedCart, freshStore.products);
            saveSlugCart(vendor.slug, validItems);
            setStoredCart(validItems);
            setLoadState({ status: 'ready', store: freshStore });

            setSelectedZoneLabel((currentZone) => {
              if (
                currentZone &&
                freshStore.vendor.delivery_zones.some((zone) => zone.label === currentZone)
              ) {
                return currentZone;
              }
              return '';
            });

            const detailSuffix =
              conflictChanges.length > 0
                ? ` (${conflictChanges.join('; ')}). Review your updated order below.`
                : ' Your order has been refreshed with the latest prices and stock.';
            setSubmitOrderError(`${baseMessage}${detailSuffix}`);
          } catch {
            setSubmitOrderError(baseMessage);
          }
        } else {
          setSubmitOrderError(baseMessage);
        }
      } finally {
        isSubmittingOrderRef.current = false;
        setIsSubmittingOrder(false);
      }
    },
    [loadState, navigate],
  );

  if (loadState.status === 'loading') {
    return <StorefrontSkeleton />;
  }

  if (loadState.status === 'not_found') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12">
        <div className="surface-card-elevated rounded-3xl p-6 text-center">
          <p className="text-xs font-semibold tracking-widest text-stone-500 uppercase">404</p>
          <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-stone-950">
            Store not found
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            We couldn&apos;t find a ShopEasy storefront at{' '}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-stone-900">
              /{slug ?? ''}
            </code>
            . Double-check the vendor&apos;s link or try the demo store.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              id="not-found-demo-link"
              to="/demo-scents"
              className="focus-ring inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
            >
              Visit Demo Store (/demo-scents)
            </Link>
            <Link
              id="not-found-home-link"
              to="/"
              className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-stone-200 bg-white px-4 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50"
            >
              Back to ShopEasy Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (loadState.status === 'error') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12">
        <div className="surface-card-elevated rounded-3xl p-6 text-center">
          <p className="text-xs font-semibold tracking-widest text-amber-700 uppercase">
            Connection issue
          </p>
          <h1 className="font-display mt-2 text-xl font-extrabold tracking-tight text-stone-950">
            Couldn&apos;t load storefront
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">{loadState.message}</p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              id="storefront-retry-button"
              type="button"
              onClick={handleRetry}
              className="focus-ring inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
            >
              Try Again
            </button>
            <Link
              id="error-home-link"
              to="/"
              className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-stone-200 bg-white px-4 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50"
            >
              Back to ShopEasy Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const { vendor } = loadState.store;
  const hasCartBar = totalCartItems > 0 && !isCheckoutOpen;

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 text-stone-900">
      <StorefrontHeader
        vendor={vendor}
        totalCount={products.length}
        inStockCount={inStockCount}
      />

      {products.length > 0 ? (
        <StorefrontFilters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          categories={categories}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          inStockOnly={inStockOnly}
          onToggleInStockOnly={() => setInStockOnly((current) => !current)}
          accentColor={vendor.accent_color}
        />
      ) : null}

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-4 pb-10">
        {removedNoticeCount > 0 ? (
          <div
            role="status"
            className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950"
          >
            <span>
              {removedNoticeCount}{' '}
              {removedNoticeCount === 1
                ? 'unavailable item was removed'
                : 'unavailable items were removed'}{' '}
              from your saved order.
            </span>
            <button
              id="dismiss-reconciliation-notice"
              type="button"
              onClick={() => setRemovedNoticeCount(0)}
              aria-label="Dismiss notice"
              className="focus-ring inline-flex min-h-11 shrink-0 items-center rounded-lg px-2.5 font-semibold text-amber-900 hover:bg-amber-100"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {products.length === 0 ? (
          <section className="surface-card px-5 py-12 text-center">
            <h2 className="font-display text-lg font-bold tracking-tight text-stone-900">
              Price list is being updated
            </h2>
            <p className="mt-1.5 text-sm text-stone-600">
              {vendor.name} hasn&apos;t added any products yet. Check back shortly.
            </p>
          </section>
        ) : filteredProducts.length === 0 ? (
          <section className="surface-card px-5 py-12 text-center">
            <h2 className="font-display text-lg font-bold tracking-tight text-stone-900">
              No matching products
            </h2>
            <p className="mt-1.5 text-sm text-stone-600">
              Try a different search word or clear your active filters to see all {products.length}{' '}
              items.
            </p>
            <button
              id="storefront-clear-filters-button"
              type="button"
              onClick={handleClearFilters}
              className="focus-ring mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-stone-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
            >
              Clear filters
            </button>
          </section>
        ) : (
          <>
            {hasActiveFilters ? (
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="font-price text-xs font-medium text-stone-600">
                  Showing {filteredProducts.length} of {products.length}{' '}
                  {products.length === 1 ? 'item' : 'items'}
                </p>
                <button
                  id="storefront-reset-filters-inline"
                  type="button"
                  onClick={handleClearFilters}
                  className="focus-ring inline-flex min-h-11 items-center rounded-lg px-2.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-200/70 hover:text-stone-950"
                >
                  Reset filters
                </button>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  quantity={cartQtyById.get(product.id) ?? 0}
                  accentColor={vendor.accent_color}
                  onSelect={setSelectedProduct}
                  onAdd={handleAddToCart}
                  onIncrement={handleAddToCart}
                  onDecrement={handleDecrementFromCart}
                />
              ))}
            </div>
          </>
        )}

        {vendor.delivery_zones.length > 0 ? (
          <section
            aria-label="Delivery rates"
            className="surface-card mt-8 p-4"
          >
            <h2 className="font-display text-xs font-bold tracking-[0.04em] text-stone-600 uppercase">
              Delivery Zones
            </h2>
            <ul className="mt-2.5 divide-y divide-stone-100 text-sm">
              {vendor.delivery_zones.map((zone, index) => (
                <li
                  key={`${zone.label}-${index}`}
                  className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                >
                  <span className="min-w-0 truncate text-stone-700">{zone.label}</span>
                  <span
                    className={`font-price shrink-0 font-semibold ${
                      zone.fee === 0 ? 'text-emerald-700' : 'text-stone-900'
                    }`}
                  >
                    {zone.fee === 0 ? 'Free' : formatNaira(zone.fee)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>

      <footer
        className={`border-t border-stone-200/85 bg-white py-4 ${
          hasCartBar ? 'pb-24' : ''
        }`}
      >
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 text-xs text-stone-500">
          <span className="min-w-0 truncate font-medium text-stone-600">{vendor.name}</span>
          <div className="flex shrink-0 items-center gap-3">
            <Link
              id="storefront-admin-link"
              to={`/${encodeURIComponent(vendor.slug)}/admin/login`}
              className="focus-ring inline-flex min-h-11 items-center rounded-lg px-1.5 font-medium text-stone-500 transition-colors hover:text-stone-900"
            >
              Store Admin
            </Link>
            <span className="text-stone-300" aria-hidden="true">
              /
            </span>
            <Link
              to="/"
              className="focus-ring inline-flex min-h-11 items-center rounded-lg px-1.5 font-medium text-stone-600 transition-colors hover:text-stone-950"
            >
              Powered by ShopEasy
            </Link>
          </div>
        </div>
      </footer>

      <ProductQuickViewSheet
        product={selectedProduct}
        vendorName={vendor.name}
        accentColor={vendor.accent_color}
        quantity={selectedProduct ? (cartQtyById.get(selectedProduct.id) ?? 0) : 0}
        onAdd={handleAddToCart}
        onIncrement={handleAddToCart}
        onDecrement={handleDecrementFromCart}
        onClose={handleCloseQuickView}
      />

      {hasCartBar ? (
        <StickyCartBar
          itemCount={totalCartItems}
          subtotal={cartSubtotal}
          accentColor={vendor.accent_color}
          onReviewOrder={handleOpenCheckout}
        />
      ) : null}

      {isCheckoutOpen ? (
        <CheckoutDrawer
          vendor={vendor}
          items={resolvedCartItems}
          subtotal={cartSubtotal}
          selectedZoneLabel={selectedZoneLabel}
          onSelectZone={setSelectedZoneLabel}
          buyerProfile={buyerProfile}
          onBuyerProfileChange={handleBuyerProfileChange}
          orderNotes={orderNotes}
          onOrderNotesChange={setOrderNotes}
          onIncrementItem={handleAddToCart}
          onDecrementItem={handleDecrementFromCart}
          onClearCart={handleClearCart}
          onSubmitOrder={handleSubmitOrder}
          isSubmitting={isSubmittingOrder}
          submitError={submitOrderError}
          onClearSubmitError={handleClearSubmitError}
          onClose={handleCloseCheckout}
        />
      ) : null}
    </div>
  );
}

export function StorefrontPage() {
  const { slug } = useParams();
  return <StorefrontView key={slug ?? '__missing__'} slug={slug} />;
}
