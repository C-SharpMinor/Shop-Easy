import { formatNaira } from '@shared/formatNaira';
import type { CreateProductRequest, Product } from '@shared/types';
import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { uploadAdminImage } from '../../lib/api';
import { compressProductImage, formatFileSize } from '../../lib/imageCompress';
import { getContrastTextColor, getSafeAccentColor } from '../../lib/theme';

interface ProductFormSheetProps {
  slug: string;
  accentColor: string;
  product: Product | null;
  existingCategories: string[];
  defaultSortOrder: number;
  isDeleting?: boolean;
  onSave: (payload: CreateProductRequest, editingProductId: string | null) => Promise<void>;
  onDelete?: (product: Product) => Promise<void>;
  onAuthExpired?: (error: unknown) => boolean;
  onClose: () => void;
}

type InvalidFieldKey = 'name' | 'category' | 'price' | 'sortOrder' | 'imageUrl' | null;

const FIELD_ELEMENT_IDS: Record<Exclude<InvalidFieldKey, null>, string> = {
  name: 'product-name-input',
  category: 'product-category-input',
  price: 'product-price-input',
  sortOrder: 'product-sort-order-input',
  imageUrl: 'product-image-url-input',
};

function formatGroupedDigits(rawDigits: string): string {
  const digits = rawDigits.replace(/[^\d]/g, '');
  if (!digits) {
    return '';
  }
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isFinite(parsed)) {
    return digits;
  }
  return parsed.toLocaleString('en-NG');
}

export function ProductFormSheet({
  slug,
  accentColor,
  product,
  existingCategories,
  defaultSortOrder,
  isDeleting = false,
  onSave,
  onDelete,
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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [invalidField, setInvalidField] = useState<InvalidFieldKey>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const safeAccent = getSafeAccentColor(accentColor);
  const accentText = getContrastTextColor(safeAccent);
  const isBusy = isUploading || isSaving || isDeleting;

  const isDirty = useMemo(() => {
    const initialName = product?.name ?? '';
    const initialCategory = product?.category ?? '';
    const initialPrice = product ? String(product.price_ngn) : '';
    const initialSort = String(product?.sort_order ?? defaultSortOrder);
    const initialStock = product?.in_stock ?? true;
    const initialImage = product?.image_url ?? '';

    return (
      name.trim() !== initialName.trim() ||
      category.trim() !== initialCategory.trim() ||
      priceText.replace(/[^\d]/g, '') !== initialPrice ||
      sortOrderText.trim() !== initialSort ||
      inStock !== initialStock ||
      imageUrl.trim() !== initialImage.trim()
    );
  }, [product, defaultSortOrder, name, category, priceText, sortOrderText, inStock, imageUrl]);

  useEffect(() => {
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isBusy) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.style.overflow = previousBodyOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isBusy, onClose]);

  const focusField = (fieldKey: Exclude<InvalidFieldKey, null>) => {
    setInvalidField(fieldKey);
    if (fieldKey === 'imageUrl') {
      setShowUrlField(true);
    }
    window.requestAnimationFrame(() => {
      const targetEl = document.getElementById(FIELD_ELEMENT_IDS[fieldKey]);
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (targetEl instanceof HTMLElement) {
        targetEl.focus();
      }
    });
  };

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = '';
    if (!selectedFile) {
      return;
    }

    setErrorMessage(null);
    setInvalidField(null);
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

  const handleConfirmDelete = async () => {
    if (!product || !onDelete || isBusy) {
      return;
    }
    setErrorMessage(null);
    await onDelete(product);
    onClose();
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
      focusField('name');
      return;
    }

    if (trimmedName.length > 140) {
      setErrorMessage('Product name must be 140 characters or less.');
      focusField('name');
      return;
    }

    if (!trimmedCategory) {
      setErrorMessage('Please enter or pick a category.');
      focusField('category');
      return;
    }

    if (trimmedCategory.length > 60) {
      setErrorMessage('Category must be 60 characters or less.');
      focusField('category');
      return;
    }

    if (!Number.isSafeInteger(parsedPrice) || parsedPrice < 0 || parsedPrice > 100_000_000) {
      setErrorMessage('Enter a valid whole Naira price (0 – 100,000,000).');
      focusField('price');
      return;
    }

    if (!Number.isSafeInteger(parsedSortOrder) || parsedSortOrder < -1000 || parsedSortOrder > 10000) {
      setErrorMessage('Display order must be a whole number between -1000 and 10000.');
      focusField('sortOrder');
      return;
    }

    const trimmedUrl = imageUrl.trim();
    if (trimmedUrl) {
      if (trimmedUrl.length > 2048) {
        setErrorMessage('Image URL is too long.');
        focusField('imageUrl');
        return;
      }
      try {
        const parsed = new URL(trimmedUrl);
        const isLocalDevHttp =
          import.meta.env.DEV &&
          parsed.protocol === 'http:' &&
          (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
        if (parsed.protocol !== 'https:' && !isLocalDevHttp) {
          setErrorMessage('Image URL must start with https://.');
          focusField('imageUrl');
          return;
        }
      } catch {
        setErrorMessage('Please enter a valid image URL or clear the field.');
        focusField('imageUrl');
        return;
      }
    }

    setInvalidField(null);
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
          if (isBusy) {
            return;
          }
          if (isDirty) {
            setConfirmDiscard(true);
            return;
          }
          onClose();
        }}
        className="animate-fade-in fixed inset-0 bg-stone-950/50 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="surface-sheet animate-sheet-up relative z-10 flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl">
        <div className="flex items-center justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-stone-300/90" />
        </div>

        <header className="flex items-center justify-between gap-2 border-b border-stone-200/85 px-5 py-3">
          <h2
            id="product-form-sheet-title"
            className="font-display min-w-0 truncate text-lg font-extrabold tracking-[-0.02em] text-stone-950"
          >
            {isEditing ? 'Edit Product' : 'Add New Product'}
          </h2>

          <div className="flex shrink-0 items-center gap-2">
            {isEditing && product && onDelete ? (
              <button
                id="product-form-delete-button"
                type="button"
                disabled={isBusy}
                aria-expanded={confirmDelete}
                onClick={() => {
                  setConfirmDiscard(false);
                  setConfirmDelete((current) => !current);
                }}
                className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 transition-colors hover:border-rose-300 hover:bg-rose-100 hover:text-rose-800 disabled:opacity-50"
              >
                <svg
                  className="h-3.5 w-3.5 shrink-0 text-rose-600"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  aria-hidden="true"
                >
                  <path
                    d="M4.5 6h11M8 6V4.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V6m2 0-.65 9.2a1.5 1.5 0 0 1-1.5 1.3H8.15a1.5 1.5 0 0 1-1.5-1.3L6 6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Delete</span>
              </button>
            ) : null}

            <button
              id="product-form-close"
              type="button"
              disabled={isBusy}
              onClick={onClose}
              aria-label="Close product form"
              className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-stone-200/80 bg-stone-100/90 text-stone-700 transition-colors hover:bg-stone-200 hover:text-stone-950 disabled:opacity-50"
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
          </div>
        </header>

        {confirmDelete && product ? (
          <div
            id="product-form-delete-confirm-bar"
            role="alert"
            className="animate-fade-in flex flex-wrap items-center justify-between gap-2 border-b border-rose-200 bg-rose-50 px-5 py-3"
          >
            <p className="min-w-0 flex-1 text-xs font-bold text-rose-900">
              Delete <span className="underline">{product.name}</span> permanently?
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <button
                id="product-form-delete-cancel"
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmDelete(false)}
                className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100"
              >
                Keep
              </button>
              <button
                id="product-form-delete-confirm"
                type="button"
                disabled={isBusy}
                onClick={() => void handleConfirmDelete()}
                className="focus-ring inline-flex min-h-11 items-center rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        ) : null}

        <form
          id="admin-product-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
            {/* Photo Upload */}
            <div className="rounded-2xl border border-stone-200/95 bg-stone-50/75 p-3.5">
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
                    <div className="flex h-full w-full flex-col items-center justify-center text-stone-500">
                      <svg
                        className="h-6 w-6 text-stone-400"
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
                      className="focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 text-xs font-bold text-stone-900 shadow-xs transition-colors hover:bg-stone-100 disabled:opacity-60"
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
                        className="focus-ring inline-flex min-h-11 items-center rounded-xl px-2.5 text-xs font-semibold text-stone-600 transition-colors hover:bg-stone-200/60 hover:text-rose-700"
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
                  className="focus-ring inline-flex min-h-11 items-center rounded-lg px-1.5 text-xs font-semibold text-stone-600 transition-colors hover:text-stone-950"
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
                    aria-invalid={invalidField === 'imageUrl'}
                    onChange={(event) => {
                      setImageUrl(event.target.value);
                      setFailedPreviewUrl(null);
                      if (invalidField === 'imageUrl') {
                        setInvalidField(null);
                        setErrorMessage(null);
                      }
                    }}
                    placeholder="https://..."
                    className="input-field h-11 w-full px-3 text-base text-stone-900 sm:text-sm"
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
                aria-invalid={invalidField === 'name'}
                onChange={(event) => {
                  setName(event.target.value);
                  if (invalidField === 'name') {
                    setInvalidField(null);
                    setErrorMessage(null);
                  }
                }}
                placeholder="e.g. Oud Royale 100ml EDP"
                className="input-field h-11 w-full px-3.5 text-base text-stone-900 sm:text-sm"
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
                aria-invalid={invalidField === 'category'}
                onChange={(event) => {
                  setCategory(event.target.value);
                  if (invalidField === 'category') {
                    setInvalidField(null);
                    setErrorMessage(null);
                  }
                }}
                placeholder="e.g. Eau de Parfum, Oils"
                className="input-field h-11 w-full px-3.5 text-base text-stone-900 sm:text-sm"
              />

              {existingCategories.length > 0 ? (
                <div className="relative -mx-1 mt-2">
                  <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-1 pr-8 pb-0.5">
                    {existingCategories.map((existing) => {
                      const selected = category.trim().toLowerCase() === existing.toLowerCase();
                      return (
                        <button
                          key={existing}
                          type="button"
                          disabled={isBusy}
                          onClick={(event) => {
                            setCategory(existing);
                            if (invalidField === 'category') {
                              setInvalidField(null);
                              setErrorMessage(null);
                            }
                            event.currentTarget.scrollIntoView({
                              behavior: 'smooth',
                              block: 'nearest',
                              inline: 'center',
                            });
                          }}
                          className={`focus-ring inline-flex min-h-11 shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                            selected
                              ? 'border-stone-900 bg-stone-900 text-white'
                              : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300 hover:text-stone-950'
                          }`}
                        >
                          {existing}
                        </button>
                      );
                    })}
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-linear-to-l from-white to-transparent"
                  />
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
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-bold text-stone-500"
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
                    value={formatGroupedDigits(priceText)}
                    aria-invalid={invalidField === 'price'}
                    onChange={(event) => {
                      setPriceText(event.target.value.replace(/[^\d]/g, '').slice(0, 9));
                      if (invalidField === 'price') {
                        setInvalidField(null);
                        setErrorMessage(null);
                      }
                    }}
                    placeholder="45,000"
                    className="input-field font-price h-11 w-full pr-3 pl-7 text-base font-bold text-stone-950 placeholder:font-normal sm:text-sm"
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
                  aria-invalid={invalidField === 'sortOrder'}
                  onChange={(event) => {
                    setSortOrderText(event.target.value);
                    if (invalidField === 'sortOrder') {
                      setInvalidField(null);
                      setErrorMessage(null);
                    }
                  }}
                  className="input-field font-price h-11 w-full px-3.5 text-base text-stone-900 sm:text-sm"
                />
                <p className="mt-1 text-[11px] text-stone-500">Lower shows first</p>
              </div>
            </div>

            {/* In Stock Switch */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/85 bg-stone-50/75 px-4 py-2.5">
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
                className="group/switch flex min-h-11 items-center pl-2 focus:outline-none"
              >
                <span
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors group-focus-visible/switch:ring-2 group-focus-visible/switch:ring-stone-900/30 group-focus-visible/switch:ring-offset-2 ${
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
          </div>

          {confirmDiscard ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 border-t border-amber-200 bg-amber-50 px-5 py-2.5 text-xs font-semibold text-amber-950"
            >
              <span>Discard unsaved changes?</span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="focus-ring inline-flex min-h-10 items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700"
                >
                  Keep Editing
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="focus-ring inline-flex min-h-10 items-center rounded-xl bg-stone-900 px-3 text-xs font-bold text-white"
                >
                  Discard
                </button>
              </div>
            </div>
          ) : null}

          {errorMessage ? (
            <div className="border-t border-rose-200/80 bg-rose-50/95 px-5 py-2.5">
              <p
                id="product-form-error"
                role="alert"
                className="text-xs leading-snug font-semibold text-rose-900"
              >
                {errorMessage}
              </p>
            </div>
          ) : null}

          <footer className="border-t border-stone-200/85 bg-white px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <button
              id="product-form-submit"
              type="submit"
              disabled={isBusy}
              style={{ backgroundColor: safeAccent, color: accentText }}
              className="focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold shadow-xs ring-1 ring-inset ring-black/8 transition-opacity hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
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
