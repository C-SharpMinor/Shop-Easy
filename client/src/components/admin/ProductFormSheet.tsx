import { formatNaira } from '@shared/formatNaira';
import type { CreateProductRequest, Product } from '@shared/types';
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { uploadAdminImage } from '../../lib/api';
import { compressProductImage, formatFileSize } from '../../lib/imageCompress';
import { getContrastTextColor, getSafeAccentColor } from '../../lib/theme';

interface ProductFormSheetProps {
  slug: string;
  accentColor: string;
  product: Product | null;
  existingCategories: string[];
  defaultSortOrder: number;
  onSave: (payload: CreateProductRequest, editingProductId: string | null) => Promise<void>;
  onAuthExpired?: (error: unknown) => boolean;
  onClose: () => void;
}

export function ProductFormSheet({
  slug,
  accentColor,
  product,
  existingCategories,
  defaultSortOrder,
  onSave,
  onAuthExpired,
  onClose,
}: ProductFormSheetProps) {
  const isEditing = Boolean(product);

  const [name, setName] = useState(product?.name ?? '');
  const [category, setCategory] = useState(product?.category ?? '');
  const [priceText, setPriceText] = useState(product ? String(product.price_ngn) : '');
  const [sortOrderText, setSortOrderText] = useState(
    String(product?.sort_order ?? defaultSortOrder),
  );
  const [inStock, setInStock] = useState(product?.in_stock ?? true);
  const [imageUrl, setImageUrl] = useState<string>(product?.image_url ?? '');
  const [showUrlField, setShowUrlField] = useState(false);
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const safeAccent = getSafeAccentColor(accentColor);
  const accentText = getContrastTextColor(safeAccent);
  const isBusy = isUploading || isSaving;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isBusy) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isBusy, onClose]);

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = '';
    if (!selectedFile) {
      return;
    }

    setErrorMessage(null);
    setUploadNote(null);
    setIsUploading(true);

    try {
      const compressed = await compressProductImage(selectedFile);
      const { imageUrl: uploadedUrl } = await uploadAdminImage(slug, compressed.file);

      setImageUrl(uploadedUrl);
      setFailedPreviewUrl(null);
      setUploadNote(
        `Uploaded (${compressed.width}×${compressed.height} · ${formatFileSize(compressed.compressedBytes)}, from ${formatFileSize(compressed.originalBytes)})`,
      );
    } catch (error: unknown) {
      if (onAuthExpired?.(error)) {
        return;
      }
      setErrorMessage(
        error instanceof Error ? error.message : 'Photo upload failed. Please try again.',
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) {
      return;
    }

    const trimmedName = name.trim();
    const trimmedCategory = category.trim();
    const priceDigits = priceText.replace(/[^\d]/g, '');
    const parsedPrice = priceDigits ? Number.parseInt(priceDigits, 10) : Number.NaN;
    const parsedSortOrder =
      sortOrderText.trim() === '' ? 0 : Number.parseInt(sortOrderText.trim(), 10);

    if (!trimmedName) {
      setErrorMessage('Please enter a product name.');
      return;
    }

    if (trimmedName.length > 140) {
      setErrorMessage('Product name must be 140 characters or less.');
      return;
    }

    if (!trimmedCategory) {
      setErrorMessage('Please enter or pick a category.');
      return;
    }

    if (trimmedCategory.length > 60) {
      setErrorMessage('Category must be 60 characters or less.');
      return;
    }

    if (!Number.isSafeInteger(parsedPrice) || parsedPrice < 0 || parsedPrice > 100_000_000) {
      setErrorMessage('Enter a valid whole Naira price (0 – 100,000,000).');
      return;
    }

    if (!Number.isSafeInteger(parsedSortOrder) || parsedSortOrder < -1000 || parsedSortOrder > 10000) {
      setErrorMessage('Display order must be a whole number between -1000 and 10000.');
      return;
    }

    const trimmedUrl = imageUrl.trim();
    if (trimmedUrl) {
      if (trimmedUrl.length > 2048) {
        setErrorMessage('Image URL is too long.');
        return;
      }
      try {
        const parsed = new URL(trimmedUrl);
        const isLocalDevHttp =
          parsed.protocol === 'http:' &&
          (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
        if (parsed.protocol !== 'https:' && !isLocalDevHttp) {
          setErrorMessage('Image URL must start with https://.');
          return;
        }
      } catch {
        setErrorMessage('Please enter a valid image URL or clear the field.');
        return;
      }
    }

    setErrorMessage(null);
    setIsSaving(true);

    try {
      await onSave(
        {
          name: trimmedName,
          category: trimmedCategory,
          price_ngn: parsedPrice,
          image_url: trimmedUrl || null,
          in_stock: inStock,
          sort_order: parsedSortOrder,
        },
        product?.id ?? null,
      );
      onClose();
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not save product. Please try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const parsedPreviewPrice = priceText.replace(/[^\d]/g, '')
    ? Number.parseInt(priceText.replace(/[^\d]/g, ''), 10)
    : null;
  const trimmedImageUrl = imageUrl.trim();
  const showPreviewImage = Boolean(trimmedImageUrl) && failedPreviewUrl !== trimmedImageUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-sheet-title"
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
    >
      <div
        onClick={() => {
          if (!isBusy) {
            onClose();
          }
        }}
        className="animate-fade-in fixed inset-0 bg-stone-950/50 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="animate-sheet-up relative z-10 flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-stone-200" />
        </div>

        <header className="flex items-center justify-between gap-3 border-b border-stone-200/80 px-5 py-3.5">
          <h2
            id="product-form-sheet-title"
            className="font-display text-lg font-extrabold tracking-tight text-stone-950"
          >
            {isEditing ? 'Edit Product' : 'Add New Product'}
          </h2>

          <button
            id="product-form-close"
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label="Close product form"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-700 hover:bg-stone-200 hover:text-stone-950 disabled:opacity-50"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <form
          id="admin-product-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
            {/* Photo Upload */}
            <div className="rounded-2xl border border-stone-200/90 bg-stone-50/70 p-3.5">
              <div className="flex items-center gap-3.5">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-stone-200 bg-white">
                  {showPreviewImage ? (
                    <img
                      src={trimmedImageUrl}
                      alt="Product preview"
                      referrerPolicy="no-referrer"
                      onError={() => setFailedPreviewUrl(trimmedImageUrl)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center text-stone-400">
                      <svg
                        className="h-6 w-6"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        aria-hidden="true"
                      >
                        <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
                        <circle cx="9" cy="10" r="1.5" />
                        <path d="m6.5 16.5 4.2-4.2 3.1 3.1 2.2-2.2 2 2.3" strokeLinejoin="round" />
                      </svg>
                      <span className="mt-1 text-[10px] font-medium">No photo</span>
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    ref={fileInputRef}
                    id="product-photo-file-input"
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelected}
                    className="sr-only"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      id="product-upload-photo-button"
                      type="button"
                      disabled={isBusy}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 text-xs font-bold text-stone-900 shadow-xs transition-colors hover:bg-stone-100 disabled:opacity-60"
                    >
                      {isUploading ? (
                        <>
                          <span
                            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-stone-700 border-t-transparent"
                            aria-hidden="true"
                          />
                          <span>Compressing &amp; uploading...</span>
                        </>
                      ) : (
                        <span>{trimmedImageUrl ? 'Change Photo' : 'Upload Photo'}</span>
                      )}
                    </button>

                    {trimmedImageUrl ? (
                      <button
                        id="product-remove-photo-button"
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setImageUrl('');
                          setUploadNote(null);
                          setFailedPreviewUrl(null);
                        }}
                        className="inline-flex min-h-11 items-center rounded-xl px-2.5 text-xs font-semibold text-stone-500 hover:bg-stone-200/60 hover:text-rose-700"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>

                  <p className="text-[11px] leading-snug text-stone-500">
                    Auto-resized to ≤ 800px for fast Nigerian mobile browsing.
                  </p>
                </div>
              </div>

              {uploadNote ? (
                <p className="mt-2 text-[11px] font-medium text-emerald-800">{uploadNote}</p>
              ) : null}

              <div className="mt-2">
                <button
                  id="product-toggle-url-field"
                  type="button"
                  onClick={() => setShowUrlField((current) => !current)}
                  className="inline-flex min-h-11 items-center text-xs font-semibold text-stone-600 hover:text-stone-950"
                >
                  {showUrlField ? 'Hide image URL' : 'Or paste image URL'}
                </button>

                {showUrlField ? (
                  <input
                    id="product-image-url-input"
                    type="url"
                    maxLength={2048}
                    disabled={isBusy}
                    value={imageUrl}
                    onChange={(event) => {
                      setImageUrl(event.target.value);
                      setFailedPreviewUrl(null);
                    }}
                    placeholder="https://..."
                    className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none sm:text-sm"
                  />
                ) : null}
              </div>
            </div>

            {/* Product Name */}
            <div>
              <label
                htmlFor="product-name-input"
                className="mb-1 block text-xs font-semibold text-stone-700"
              >
                Product Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="product-name-input"
                type="text"
                maxLength={140}
                required
                disabled={isBusy}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Oud Royale 100ml EDP"
                className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none sm:text-sm"
              />
            </div>

            {/* Category + Quick Picks */}
            <div>
              <label
                htmlFor="product-category-input"
                className="mb-1 block text-xs font-semibold text-stone-700"
              >
                Category <span className="text-rose-600">*</span>
              </label>
              <input
                id="product-category-input"
                type="text"
                maxLength={60}
                required
                disabled={isBusy}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                placeholder="e.g. Eau de Parfum, Perfume Oils, Gift Sets"
                className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none sm:text-sm"
              />

              {existingCategories.length > 0 ? (
                <div className="no-scrollbar -mx-1 mt-2 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
                  {existingCategories.map((existing) => {
                    const selected = category.trim().toLowerCase() === existing.toLowerCase();
                    return (
                      <button
                        key={existing}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setCategory(existing)}
                        className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-3.5 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300'
                        }`}
                      >
                        {existing}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {/* Price & Sort Order */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="product-price-input"
                  className="mb-1 block text-xs font-semibold text-stone-700"
                >
                  Price (₦) <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-bold text-stone-400"
                  >
                    ₦
                  </span>
                  <input
                    id="product-price-input"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    disabled={isBusy}
                    value={priceText}
                    onChange={(event) =>
                      setPriceText(event.target.value.replace(/[^\d]/g, '').slice(0, 9))
                    }
                    placeholder="45000"
                    className="font-price h-11 w-full rounded-xl border border-stone-200 bg-white pr-3 pl-7 text-base font-bold text-stone-950 placeholder:font-normal placeholder:text-stone-400 focus:border-stone-500 focus:outline-none sm:text-sm"
                  />
                </div>
                {parsedPreviewPrice !== null && Number.isFinite(parsedPreviewPrice) ? (
                  <p className="font-price mt-1 text-[11px] font-medium text-stone-500">
                    Displays as {formatNaira(parsedPreviewPrice)}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="product-sort-order-input"
                  className="mb-1 block text-xs font-semibold text-stone-700"
                >
                  Display Order
                </label>
                <input
                  id="product-sort-order-input"
                  type="number"
                  inputMode="numeric"
                  disabled={isBusy}
                  value={sortOrderText}
                  onChange={(event) => setSortOrderText(event.target.value)}
                  className="font-price h-11 w-full rounded-xl border border-stone-200 bg-white px-3.5 text-base text-stone-900 focus:border-stone-500 focus:outline-none sm:text-sm"
                />
                <p className="mt-1 text-[11px] text-stone-400">Lower shows first</p>
              </div>
            </div>

            {/* In Stock Switch */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-stone-50/70 px-4 py-2.5">
              <div>
                <p className="text-sm font-semibold text-stone-900">Available in stock</p>
                <p className="text-xs text-stone-500">Buyers can add this item to their order</p>
              </div>

              <button
                id="product-form-stock-switch"
                type="button"
                role="switch"
                aria-checked={inStock}
                disabled={isBusy}
                onClick={() => setInStock((current) => !current)}
                className="flex min-h-11 items-center pl-2"
              >
                <span
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                    inStock ? 'bg-emerald-600' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                      inStock ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>
            </div>

            {errorMessage ? (
              <p
                id="product-form-error"
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900"
              >
                {errorMessage}
              </p>
            ) : null}
          </div>

          <footer className="border-t border-stone-200/80 bg-white px-5 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
            <button
              id="product-form-submit"
              type="submit"
              disabled={isBusy}
              style={{ backgroundColor: safeAccent, color: accentText }}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold shadow-xs transition-opacity hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                    aria-hidden="true"
                  />
                  <span>{isEditing ? 'Saving changes...' : 'Adding product...'}</span>
                </>
              ) : (
                <span>{isEditing ? 'Save Changes' : 'Add Product'}</span>
              )}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
