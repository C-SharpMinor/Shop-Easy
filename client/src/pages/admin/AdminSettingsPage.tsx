import { normalizeWhatsAppDigits } from '@shared/delivery';
import { type ChangeEvent, type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { DeliveryZonesEditor } from '../../components/admin/DeliveryZonesEditor';
import { ApiError, updateAdminSettings, uploadAdminImage } from '../../lib/api';
import { compressProductImage, formatFileSize } from '../../lib/imageCompress';
import {
  ACCENT_COLOR_PRESETS,
  buildSettingsPayload,
  createSettingsDraft,
  hasSettingsErrors,
  isSettingsDirty,
  normalizeHexColorInput,
  type SettingsFormDraft,
  type SettingsValidationErrors,
  validateSettingsDraft,
} from '../../lib/settingsValidation';
import { getContrastTextColor, getSafeAccentColor, getStoreInitials } from '../../lib/theme';
import { useAdminContext } from './adminContext';

interface ToastMessage {
  text: string;
  tone: 'success' | 'error';
}

async function copyLinkToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to textarea selection
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function AdminSettingsPage() {
  const { vendor, setVendor } = useAdminContext();
  const navigate = useNavigate();

  const [draft, setDraft] = useState<SettingsFormDraft>(() => createSettingsDraft(vendor));
  const [errors, setErrors] = useState<SettingsValidationErrors>({ zoneErrors: {} });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoUploadNote, setLogoUploadNote] = useState<string | null>(null);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const [showLogoUrlField, setShowLogoUrlField] = useState(false);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  const [linkCopied, setLinkCopied] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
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
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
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

  const dirty = useMemo(() => isSettingsDirty(draft, vendor), [draft, vendor]);
  const storefrontUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/${vendor.slug}`
      : `/${vendor.slug}`;

  const previewAccent = getSafeAccentColor(
    normalizeHexColorInput(draft.accentColor) ?? vendor.accent_color,
  );
  const previewAccentText = getContrastTextColor(previewAccent);
  const normalizedPhonePreview = normalizeWhatsAppDigits(draft.whatsappNumber);
  const trimmedLogoUrl = draft.logoUrl.trim();
  const showLogoPreview = Boolean(trimmedLogoUrl) && failedLogoUrl !== trimmedLogoUrl;
  const isBusy = isSaving || isUploadingLogo;

  const handleCopyStoreLink = async () => {
    const ok = await copyLinkToClipboard(storefrontUrl);
    if (!ok) {
      showToast('Could not copy automatically — long-press the link to copy.', 'error');
      return;
    }

    setLinkCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setLinkCopied(false);
      copyTimerRef.current = null;
    }, 2200);
  };

  const handleLogoFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    setSubmitError(null);
    setLogoUploadError(null);
    setLogoUploadNote(null);
    setIsUploadingLogo(true);

    try {
      const compressed = await compressProductImage(file);
      const { imageUrl } = await uploadAdminImage(vendor.slug, compressed.file);

      setDraft((prev) => ({ ...prev, logoUrl: imageUrl }));
      setFailedLogoUrl(null);
      setErrors((prev) => ({ ...prev, logoUrl: undefined }));
      setLogoUploadNote(
        `Logo uploaded (${formatFileSize(compressed.compressedBytes)}) — tap Save Settings to publish.`,
      );
    } catch (error: unknown) {
      if (redirectIfAuthExpired(error)) {
        return;
      }
      const message =
        error instanceof Error ? error.message : 'Logo upload failed. Please try again.';
      setLogoUploadError(message);
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleReset = () => {
    setDraft(createSettingsDraft(vendor));
    setErrors({ zoneErrors: {} });
    setSubmitError(null);
    setLogoUploadNote(null);
    setLogoUploadError(null);
    setFailedLogoUrl(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) {
      return;
    }

    const validationErrors = validateSettingsDraft(draft);
    if (hasSettingsErrors(validationErrors)) {
      setErrors(validationErrors);
      setSubmitError('Please fix the highlighted fields above before saving.');

      const firstZoneUid = Object.keys(validationErrors.zoneErrors)[0];
      const firstErrorElementId = validationErrors.logoUrl
        ? 'settings-logo-url-input'
        : validationErrors.name
          ? 'settings-store-name'
          : validationErrors.whatsappNumber
            ? 'settings-whatsapp-number'
            : validationErrors.accentColor
              ? 'settings-accent-hex'
              : firstZoneUid
                ? `zone-label-${firstZoneUid}`
                : validationErrors.bankDetails
                  ? 'settings-bank-details'
                  : validationErrors.orderNotesPlaceholder
                    ? 'settings-order-notes-placeholder'
                    : null;

      if (firstErrorElementId) {
        const targetEl = document.getElementById(firstErrorElementId);
        targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (targetEl instanceof HTMLElement) {
          targetEl.focus();
        }
      }
      return;
    }

    setErrors({ zoneErrors: {} });
    setSubmitError(null);
    setLogoUploadError(null);
    setIsSaving(true);

    try {
      const payload = buildSettingsPayload(draft);
      const { vendor: updatedVendor } = await updateAdminSettings(vendor.slug, payload);
      setVendor(updatedVendor);
      setDraft(createSettingsDraft(updatedVendor));
      setLogoUploadNote(null);
      showToast('Store settings saved and published');
    } catch (error: unknown) {
      if (redirectIfAuthExpired(error)) {
        return;
      }
      const message =
        error instanceof Error ? error.message : 'Could not save settings. Please try again.';
      setSubmitError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-4">
      <div>
        <h1 className="font-display text-xl font-extrabold tracking-tight text-stone-950">
          Store Settings
        </h1>
        <p className="mt-0.5 text-xs font-medium text-stone-500">
          Changes apply immediately to your live storefront &amp; WhatsApp checkout.
        </p>
      </div>

      {/* Share Storefront Link Card */}
      <section
        aria-label="Share storefront link"
        className="rounded-3xl border border-stone-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
      >
        <p className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
          Share Your Store Link
        </p>
        <p className="mt-1 text-xs text-stone-600">
          Paste this link into your Instagram bio or WhatsApp status.
        </p>

        <div className="mt-3 flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5">
          <code className="min-w-0 flex-1 truncate font-mono text-xs font-semibold text-stone-900 select-all">
            {storefrontUrl}
          </code>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            id="settings-copy-store-link"
            type="button"
            onClick={() => void handleCopyStoreLink()}
            style={{ backgroundColor: previewAccent, color: previewAccentText }}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold shadow-xs transition-opacity hover:opacity-95 active:scale-[0.98]"
          >
            <span>{linkCopied ? 'Link Copied!' : 'Copy Store Link'}</span>
          </button>

          <Link
            id="settings-open-storefront"
            to={`/${encodeURIComponent(vendor.slug)}`}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-200 bg-white px-4 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100"
          >
            Open Storefront →
          </Link>
        </div>
      </section>

      <form id="admin-settings-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Store Identity & Branding */}
        <section
          aria-label="Store identity and branding"
          className="space-y-4 rounded-3xl border border-stone-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-5"
        >
          <h2 className="font-display text-sm font-extrabold tracking-tight text-stone-950">
            Store Identity &amp; Branding
          </h2>

          {/* Logo Upload */}
          <div className="rounded-2xl border border-stone-200/80 bg-stone-50/70 p-3.5">
            <div className="flex items-center gap-3.5">
              {showLogoPreview ? (
                <img
                  src={trimmedLogoUrl}
                  alt={`${draft.name || vendor.name} logo preview`}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedLogoUrl(trimmedLogoUrl)}
                  className="h-14 w-14 shrink-0 rounded-2xl border border-stone-200 bg-white object-cover"
                />
              ) : (
                <span
                  className="font-display flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold tracking-tight shadow-xs"
                  style={{ backgroundColor: previewAccent, color: previewAccentText }}
                  aria-hidden="true"
                >
                  {getStoreInitials(draft.name || vendor.name)}
                </span>
              )}

              <div className="min-w-0 flex-1 space-y-1.5">
                <input
                  ref={logoInputRef}
                  id="settings-logo-file-input"
                  type="file"
                  accept="image/*"
                  onChange={handleLogoFileSelected}
                  className="sr-only"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    id="settings-upload-logo-button"
                    type="button"
                    disabled={isBusy}
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 text-xs font-bold text-stone-900 shadow-xs hover:bg-stone-100 disabled:opacity-60"
                  >
                    {isUploadingLogo ? (
                      <>
                        <span
                          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-stone-700 border-t-transparent"
                          aria-hidden="true"
                        />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <span>{trimmedLogoUrl ? 'Change Logo' : 'Upload Logo'}</span>
                    )}
                  </button>

                  {trimmedLogoUrl ? (
                    <button
                      id="settings-remove-logo-button"
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setDraft((prev) => ({ ...prev, logoUrl: '' }));
                        setFailedLogoUrl(null);
                        setLogoUploadNote(null);
                        setLogoUploadError(null);
                      }}
                      className="inline-flex min-h-11 items-center rounded-xl px-2.5 text-xs font-semibold text-stone-500 hover:bg-stone-200/70 hover:text-rose-700"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>

                <p className="text-[11px] text-stone-500">
                  Optional square logo. Initials badge shows when blank.
                </p>
              </div>
            </div>

            {logoUploadNote ? (
              <p className="mt-2 text-[11px] font-medium text-emerald-800">{logoUploadNote}</p>
            ) : null}

            {logoUploadError ? (
              <p
                id="settings-logo-upload-error"
                role="alert"
                className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs leading-relaxed font-medium text-rose-900"
              >
                {logoUploadError}
              </p>
            ) : null}

            <div className="mt-1">
              <button
                type="button"
                onClick={() => setShowLogoUrlField((current) => !current)}
                className="inline-flex min-h-11 items-center text-xs font-semibold text-stone-600 hover:text-stone-950"
              >
                {showLogoUrlField ? 'Hide logo URL' : 'Or paste logo URL'}
              </button>

              {showLogoUrlField ? (
                <input
                  id="settings-logo-url-input"
                  type="url"
                  maxLength={2048}
                  disabled={isBusy}
                  value={draft.logoUrl}
                  onChange={(event) => {
                    setDraft((prev) => ({ ...prev, logoUrl: event.target.value }));
                    setFailedLogoUrl(null);
                    setLogoUploadError(null);
                    setErrors((prev) => ({ ...prev, logoUrl: undefined }));
                  }}
                  placeholder="https://..."
                  className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none sm:text-sm"
                />
              ) : null}

              {errors.logoUrl ? (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                  {errors.logoUrl}
                </p>
              ) : null}
            </div>
          </div>

          {/* Store Name */}
          <div>
            <label
              htmlFor="settings-store-name"
              className="mb-1 block text-xs font-semibold text-stone-700"
            >
              Store Name <span className="text-rose-600">*</span>
            </label>
            <input
              id="settings-store-name"
              type="text"
              required
              disabled={isBusy}
              value={draft.name}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, name: event.target.value }));
                setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="e.g. Velour Scents Lagos"
              className={`h-11 w-full rounded-xl border bg-white px-3.5 text-base text-stone-900 focus:outline-none sm:text-sm ${
                errors.name ? 'border-rose-500' : 'border-stone-200 focus:border-stone-500'
              }`}
            />
            {errors.name ? (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                {errors.name}
              </p>
            ) : null}
          </div>

          {/* WhatsApp Number */}
          <div>
            <label
              htmlFor="settings-whatsapp-number"
              className="mb-1 block text-xs font-semibold text-stone-700"
            >
              Order WhatsApp Number <span className="text-rose-600">*</span>
            </label>
            <input
              id="settings-whatsapp-number"
              type="tel"
              inputMode="tel"
              required
              disabled={isBusy}
              value={draft.whatsappNumber}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, whatsappNumber: event.target.value }));
                setErrors((prev) => ({ ...prev, whatsappNumber: undefined }));
              }}
              placeholder="e.g. 2348091234567 or 0809 123 4567"
              className={`font-price h-11 w-full rounded-xl border bg-white px-3.5 text-base text-stone-900 focus:outline-none sm:text-sm ${
                errors.whatsappNumber ? 'border-rose-500' : 'border-stone-200 focus:border-stone-500'
              }`}
            />
            {errors.whatsappNumber ? (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                {errors.whatsappNumber}
              </p>
            ) : normalizedPhonePreview.length >= 10 && normalizedPhonePreview.length <= 15 ? (
              <p className="mt-1 text-[11px] font-medium text-stone-500">
                Buyer orders will open{' '}
                <code className="rounded bg-stone-100 px-1 py-0.5 font-mono text-stone-800">
                  wa.me/{normalizedPhonePreview}
                </code>
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-stone-500">
                Include country code (e.g. 234809...) or a 11-digit Nigerian number (0809...).
              </p>
            )}
          </div>

          {/* Brand Accent Color */}
          <div>
            <span className="mb-2 block text-xs font-semibold text-stone-700">
              Brand Accent Color
            </span>

            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {ACCENT_COLOR_PRESETS.map((preset) => {
                const selected = previewAccent === preset.hex;
                const checkColor = getContrastTextColor(preset.hex);
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setDraft((prev) => ({ ...prev, accentColor: preset.hex }));
                      setErrors((prev) => ({ ...prev, accentColor: undefined }));
                    }}
                    title={preset.label}
                    aria-label={`Select ${preset.label} (${preset.hex})`}
                    aria-pressed={selected}
                    style={{ backgroundColor: preset.hex, color: checkColor }}
                    className={`flex h-11 w-full items-center justify-center rounded-xl transition-transform active:scale-95 ${
                      selected ? 'ring-2 ring-stone-900 ring-offset-2' : 'hover:opacity-90'
                    }`}
                  >
                    {selected ? (
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.6"
                        aria-hidden="true"
                      >
                        <path d="M4.5 10.5 8 14l7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <label
                htmlFor="settings-accent-picker"
                className="relative flex h-11 w-12 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-stone-200"
                style={{ backgroundColor: previewAccent }}
              >
                <span className="sr-only">Pick custom accent color</span>
                <input
                  id="settings-accent-picker"
                  type="color"
                  disabled={isBusy}
                  value={previewAccent}
                  onChange={(event) => {
                    setDraft((prev) => ({ ...prev, accentColor: event.target.value }));
                    setErrors((prev) => ({ ...prev, accentColor: undefined }));
                  }}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>

              <input
                id="settings-accent-hex"
                type="text"
                disabled={isBusy}
                value={draft.accentColor}
                onChange={(event) => {
                  setDraft((prev) => ({ ...prev, accentColor: event.target.value }));
                  setErrors((prev) => ({ ...prev, accentColor: undefined }));
                }}
                placeholder="#111827"
                aria-label="Custom hex color"
                className={`h-11 min-w-0 flex-1 rounded-xl border bg-white px-3 font-mono text-base text-stone-900 focus:outline-none sm:text-sm ${
                  errors.accentColor ? 'border-rose-500' : 'border-stone-200 focus:border-stone-500'
                }`}
              />

              <span
                style={{ backgroundColor: previewAccent, color: previewAccentText }}
                className="inline-flex h-11 shrink-0 items-center rounded-xl px-3.5 text-xs font-bold shadow-xs"
              >
                Button Preview
              </span>
            </div>

            {errors.accentColor ? (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                {errors.accentColor}
              </p>
            ) : null}
          </div>
        </section>

        {/* Delivery Zones */}
        <section
          aria-label="Delivery zones"
          className="space-y-3 rounded-3xl border border-stone-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-5"
        >
          <div>
            <h2 className="font-display text-sm font-extrabold tracking-tight text-stone-950">
              Delivery Zones
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              The first zone is preselected at checkout. Include &ldquo;Pickup&rdquo; in a name to
              make delivery address optional.
            </p>
          </div>

          <DeliveryZonesEditor
            zones={draft.deliveryZones}
            zoneErrors={errors.zoneErrors}
            sectionError={errors.deliveryZones}
            disabled={isBusy}
            onChange={(nextZones) => {
              setDraft((prev) => ({ ...prev, deliveryZones: nextZones }));
              setErrors((prev) => ({ ...prev, deliveryZones: undefined, zoneErrors: {} }));
            }}
          />
        </section>

        {/* Checkout & Payment Details */}
        <section
          aria-label="Checkout and payment details"
          className="space-y-4 rounded-3xl border border-stone-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-5"
        >
          <h2 className="font-display text-sm font-extrabold tracking-tight text-stone-950">
            Checkout &amp; Payment Details
          </h2>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="settings-bank-details"
                className="text-xs font-semibold text-stone-700"
              >
                Bank Transfer Details
              </label>
              <span className="font-price text-[11px] text-stone-400">
                {draft.bankDetails.trim().length}/600
              </span>
            </div>
            <textarea
              id="settings-bank-details"
              rows={3}
              disabled={isBusy}
              value={draft.bankDetails}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, bankDetails: event.target.value }));
                setErrors((prev) => ({ ...prev, bankDetails: undefined }));
              }}
              placeholder="e.g. GTBank · 0123456789 · Velour Scents Nigeria"
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none sm:text-sm ${
                errors.bankDetails ? 'border-rose-500' : 'border-stone-200 focus:border-stone-500'
              }`}
            />
            <p className="mt-1 text-[11px] text-stone-500">
              Shown in checkout, on the order confirmation screen, and in pending WhatsApp
              follow-ups.
            </p>
            {errors.bankDetails ? (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                {errors.bankDetails}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="settings-order-notes-placeholder"
              className="mb-1 block text-xs font-semibold text-stone-700"
            >
              Checkout Order Notes Prompt
            </label>
            <input
              id="settings-order-notes-placeholder"
              type="text"
              disabled={isBusy}
              value={draft.orderNotesPlaceholder}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, orderNotesPlaceholder: event.target.value }));
                setErrors((prev) => ({ ...prev, orderNotesPlaceholder: undefined }));
              }}
              placeholder="e.g. Cake inscription, preferred delivery time, or gift note"
              className={`h-11 w-full rounded-xl border bg-white px-3.5 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none sm:text-sm ${
                errors.orderNotesPlaceholder
                  ? 'border-rose-500'
                  : 'border-stone-200 focus:border-stone-500'
              }`}
            />
            {errors.orderNotesPlaceholder ? (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                {errors.orderNotesPlaceholder}
              </p>
            ) : null}
          </div>
        </section>

        {submitError ? (
          <div
            id="settings-submit-error"
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900"
          >
            {submitError}
          </div>
        ) : null}

        {/* Save Footer */}
        <div className="flex items-center gap-2.5 pt-1">
          {dirty ? (
            <button
              id="settings-reset-button"
              type="button"
              disabled={isBusy}
              onClick={handleReset}
              className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
            >
              Reset
            </button>
          ) : null}

          <button
            id="settings-save-button"
            type="submit"
            disabled={isBusy || !dirty}
            style={{ backgroundColor: previewAccent, color: previewAccentText }}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold shadow-xs transition-opacity hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isSaving ? (
              <>
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                  aria-hidden="true"
                />
                <span>Saving Settings...</span>
              </>
            ) : dirty ? (
              <span>Save Settings</span>
            ) : (
              <span>All Changes Saved</span>
            )}
          </button>
        </div>
      </form>

      {toast ? (
        <div
          role="status"
          className="animate-sheet-up fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-semibold shadow-lg"
          style={{
            backgroundColor: toast.tone === 'error' ? '#9f1239' : '#1c1917',
            color: '#ffffff',
          }}
        >
          <span className="min-w-0 flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="shrink-0 rounded-lg px-2 py-1 text-white/80 hover:text-white"
          >
            OK
          </button>
        </div>
      ) : null}
    </div>
  );
}
