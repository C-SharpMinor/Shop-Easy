import type { VendorPublic } from '@shared/types';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { adminLogin, ApiError, fetchAdminSession, fetchStore } from '../../lib/api';
import { getContrastTextColor, getSafeAccentColor, getStoreInitials } from '../../lib/theme';

const PIN_SLOTS = [0, 1, 2, 3, 4, 5] as const;

interface LoginRouteState {
  notice?: string;
  from?: string;
}

function readLoginRouteState(raw: unknown): LoginRouteState {
  if (typeof raw !== 'object' || raw === null) {
    return {};
  }
  const record = raw as Record<string, unknown>;
  return {
    notice: typeof record.notice === 'string' ? record.notice : undefined,
    from: typeof record.from === 'string' ? record.from : undefined,
  };
}

function getSafeRedirectTarget(slug: string, from?: string): string {
  const adminBase = `/${encodeURIComponent(slug)}/admin/`;
  if (from && from.startsWith(adminBase) && !from.endsWith('/login')) {
    return from;
  }
  return `/${encodeURIComponent(slug)}/admin/orders`;
}

function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  if (mins === 0) {
    return `${secs}s`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

type BootState =
  | { status: 'checking' }
  | { status: 'not_found' }
  | { status: 'ready'; vendor: VendorPublic | null; connectionWarning?: string };

interface AdminLoginViewProps {
  slug?: string;
}

function AdminLoginView({ slug }: AdminLoginViewProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = readLoginRouteState(location.state);

  const [bootState, setBootState] = useState<BootState>(() =>
    slug ? { status: 'checking' } : { status: 'not_found' },
  );
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lockoutSecondsLeft, setLockoutSecondsLeft] = useState(0);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const submittingRef = useRef(false);

  const isLockedOut = lockoutSecondsLeft > 0;

  const clampCaretToEnd = (el: HTMLInputElement | null) => {
    if (!el) return;
    try {
      const end = el.value.length;
      el.setSelectionRange(end, end);
    } catch {
      // Ignore selection errors in restricted webviews
    }
  };

  useEffect(() => {
    if (!isLockedOut) {
      return;
    }

    const timer = window.setInterval(() => {
      setLockoutSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [isLockedOut]);

  useEffect(() => {
    if (!slug) {
      return;
    }

    const controller = new AbortController();

    Promise.allSettled([
      fetchAdminSession(slug, controller.signal),
      fetchStore(slug, controller.signal),
    ]).then(([sessionResult, storeResult]) => {
      if (controller.signal.aborted) {
        return;
      }

      if (sessionResult.status === 'fulfilled') {
        navigate(getSafeRedirectTarget(slug, routeState.from), { replace: true });
        return;
      }

      if (storeResult.status === 'fulfilled') {
        setBootState({ status: 'ready', vendor: storeResult.value.vendor });
        return;
      }

      const storeError = storeResult.reason;
      if (storeError instanceof ApiError && (storeError.status === 404 || storeError.status === 400)) {
        setBootState({ status: 'not_found' });
        return;
      }

      const warningMessage =
        storeError instanceof Error
          ? storeError.message
          : 'Could not reach ShopEasy right now. Check your connection before signing in.';
      setBootState({ status: 'ready', vendor: null, connectionWarning: warningMessage });
    });

    return () => {
      controller.abort();
    };
  }, [slug, navigate, routeState.from]);

  useEffect(() => {
    if (bootState.status === 'ready' && bootState.vendor) {
      document.title = `Admin Login — ${bootState.vendor.name} | ShopEasy`;
    } else {
      document.title = 'Vendor Admin Login | ShopEasy';
    }
    return () => {
      document.title = 'ShopEasy — Live WhatsApp Price Sheets';
    };
  }, [bootState]);

  const submitPin = async (pinToSubmit: string) => {
    if (!slug || submittingRef.current || lockoutSecondsLeft > 0) {
      return;
    }

    if (pinToSubmit.length !== 6) {
      setErrorMessage('Enter your 6-digit store PIN.');
      inputRef.current?.focus();
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await adminLogin(slug, pinToSubmit);
      navigate(getSafeRedirectTarget(slug, routeState.from), { replace: true });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unable to sign in right now. Please try again.';
      setErrorMessage(message);

      if (error instanceof ApiError && error.status === 429) {
        const waitSeconds = error.retryAfterSeconds ?? 60;
        setLockoutSecondsLeft(waitSeconds);
      }

      // Only wipe the typed PIN when the server explicitly says the PIN is incorrect.
      // Keep the digits intact on transient offline/network/5xx errors so the vendor can retry.
      if (error instanceof ApiError && error.status === 401) {
        setPin('');
        window.requestAnimationFrame(() => {
          inputRef.current?.focus();
        });
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handlePinChange = (rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, '').slice(0, 6);
    const previousLength = pin.length;
    setPin(digitsOnly);
    if (errorMessage && lockoutSecondsLeft === 0) {
      setErrorMessage(null);
    }
    if (
      digitsOnly.length === 6 &&
      previousLength < 6 &&
      !submittingRef.current &&
      lockoutSecondsLeft === 0
    ) {
      void submitPin(digitsOnly);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await submitPin(pin);
  };

  if (bootState.status === 'checking') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12">
        <div className="surface-card-elevated space-y-4 rounded-3xl p-6">
          <div className="mx-auto h-14 w-14 animate-pulse rounded-2xl bg-stone-200" />
          <div className="mx-auto h-5 w-40 animate-pulse rounded bg-stone-200" />
          <div className="mx-auto h-3.5 w-52 animate-pulse rounded bg-stone-100" />
          <div className="grid grid-cols-6 gap-2 pt-3">
            {PIN_SLOTS.map((slot) => (
              <div key={slot} className="h-14 animate-pulse rounded-xl bg-stone-100" />
            ))}
          </div>
          <div className="h-12 w-full animate-pulse rounded-xl bg-stone-200" />
        </div>
      </main>
    );
  }

  if (bootState.status === 'not_found' || !slug) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12">
        <div className="surface-card-elevated rounded-3xl p-6 text-center">
          <p className="text-xs font-semibold tracking-widest text-stone-500 uppercase">404</p>
          <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-stone-950">
            Store not found
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            No ShopEasy vendor matches{' '}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-stone-900">
              /{slug ?? ''}
            </code>
            . Check the link and try again.
          </p>
          <div className="mt-6">
            <Link
              id="admin-login-not-found-home"
              to="/"
              className="focus-ring inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
            >
              Back to ShopEasy Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const vendor = bootState.vendor;
  const storeName = vendor?.name ?? `/${slug}`;
  const accentColor = getSafeAccentColor(vendor?.accent_color);
  const accentText = getContrastTextColor(accentColor);
  const showLogo = Boolean(vendor?.logo_url) && failedLogoUrl !== vendor?.logo_url;
  const activeSlotIndex = Math.min(pin.length, 5);

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 text-stone-900">
      <div className="h-[3px] w-full" style={{ backgroundColor: accentColor }} aria-hidden="true" />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-start px-4 pt-5 pb-8 sm:justify-center sm:py-8">
        <section className="surface-card-elevated rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col items-center text-center">
            {showLogo && vendor?.logo_url ? (
              <img
                src={vendor.logo_url}
                alt={`${storeName} logo`}
                referrerPolicy="no-referrer"
                onError={() => setFailedLogoUrl(vendor.logo_url)}
                className="h-14 w-14 rounded-2xl border border-stone-200/90 bg-stone-50 object-cover"
              />
            ) : (
              <span
                className="font-display flex h-14 w-14 items-center justify-center rounded-2xl text-base font-extrabold tracking-tight shadow-xs ring-1 ring-inset ring-black/8"
                style={{ backgroundColor: accentColor, color: accentText }}
                aria-hidden="true"
              >
                {getStoreInitials(storeName)}
              </span>
            )}

            <p className="mt-3 text-xs font-semibold tracking-[0.06em] text-stone-500 uppercase">
              Vendor Admin Portal
            </p>
            <h1 className="font-display mt-1 text-2xl font-extrabold tracking-[-0.025em] text-stone-950">
              {storeName}
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-stone-600">
              Enter your 6-digit store PIN to manage orders and live prices.
            </p>
          </div>

          {bootState.connectionWarning ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-amber-950"
            >
              {bootState.connectionWarning}
            </div>
          ) : null}

          {routeState.notice ? (
            <div
              role="status"
              className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-amber-950"
            >
              {routeState.notice}
            </div>
          ) : null}

          <form id="admin-pin-login-form" onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="admin-pin-input"
                  className="text-xs font-semibold text-stone-700"
                >
                  6-Digit PIN
                </label>

                <div className="flex items-center gap-2">
                  {pin.length > 0 ? (
                    <button
                      id="admin-pin-clear-button"
                      type="button"
                      disabled={isSubmitting || isLockedOut}
                      onClick={() => {
                        setPin('');
                        if (!isLockedOut) setErrorMessage(null);
                        inputRef.current?.focus();
                      }}
                      className="focus-ring inline-flex min-h-11 items-center rounded-lg px-2.5 text-xs font-semibold text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 disabled:opacity-50"
                    >
                      Clear
                    </button>
                  ) : null}

                  <button
                    id="admin-pin-toggle-visibility"
                    type="button"
                    onClick={() => setShowPin((current) => !current)}
                    aria-pressed={showPin}
                    className="focus-ring inline-flex min-h-11 items-center rounded-lg px-2.5 text-xs font-semibold text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-950"
                  >
                    {showPin ? 'Hide PIN' : 'Show PIN'}
                  </button>
                </div>
              </div>

              <div
                onClick={() => inputRef.current?.focus()}
                className="relative cursor-text"
              >
                <input
                  ref={inputRef}
                  id="admin-pin-input"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
                  disabled={isSubmitting || isLockedOut}
                  value={pin}
                  onChange={(event) => handlePinChange(event.target.value)}
                  onFocus={(event) => {
                    setIsInputFocused(true);
                    clampCaretToEnd(event.currentTarget);
                  }}
                  onClick={(event) => clampCaretToEnd(event.currentTarget)}
                  onKeyUp={(event) => clampCaretToEnd(event.currentTarget)}
                  onSelect={(event) => clampCaretToEnd(event.currentTarget)}
                  onBlur={() => setIsInputFocused(false)}
                  aria-label="6-digit store admin PIN"
                  aria-invalid={Boolean(errorMessage)}
                  className="absolute inset-0 h-full w-full cursor-text text-base opacity-0"
                />

                <div className="grid grid-cols-6 gap-2" aria-hidden="true">
                  {PIN_SLOTS.map((slotIndex) => {
                    const digit = pin[slotIndex] ?? '';
                    const isFilled = digit.length > 0;
                    const isCurrent = isInputFocused && !isLockedOut && slotIndex === activeSlotIndex;

                    return (
                      <div
                        key={slotIndex}
                        className={`font-price flex h-14 items-center justify-center rounded-xl border text-xl font-extrabold shadow-[0_1px_2px_rgb(12_10_9/0.025)] transition-colors ${
                          errorMessage
                            ? 'border-rose-500 bg-rose-50/50 text-rose-900'
                            : isCurrent
                              ? 'border-stone-900 bg-white text-stone-950 ring-3 ring-stone-900/12'
                              : isFilled
                                ? 'border-stone-400 bg-stone-50 text-stone-950'
                                : 'border-stone-200 bg-white text-stone-400'
                        }`}
                      >
                        {isFilled ? (
                          showPin ? (
                            digit
                          ) : (
                            <span className="h-2.5 w-2.5 rounded-full bg-stone-900" />
                          )
                        ) : isCurrent ? (
                          <span className="h-5 w-0.5 animate-pulse rounded-full bg-stone-900" />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {errorMessage ? (
              <p
                id="admin-login-error"
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-rose-900"
              >
                {errorMessage}
              </p>
            ) : null}

            <button
              id="admin-login-submit"
              type="submit"
              disabled={isSubmitting || isLockedOut || pin.length !== 6}
              style={{ backgroundColor: accentColor, color: accentText }}
              className="focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold shadow-xs ring-1 ring-inset ring-black/8 transition-opacity hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                    aria-hidden="true"
                  />
                  <span>Verifying PIN...</span>
                </>
              ) : isLockedOut ? (
                <span className="font-price">
                  Locked · Try again in {formatCountdown(lockoutSecondsLeft)}
                </span>
              ) : (
                <span>Unlock Admin Portal</span>
              )}
            </button>
          </form>

          <div className="mt-5 border-t border-stone-100 pt-4 text-center">
            <Link
              id="admin-login-back-storefront"
              to={`/${encodeURIComponent(slug)}`}
              className="focus-ring inline-flex max-w-full min-h-11 items-center justify-center rounded-xl px-3 text-xs font-semibold text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-950"
            >
              <span className="truncate">← Back to {storeName} Storefront</span>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

export function AdminLoginPage() {
  const { slug } = useParams();
  return <AdminLoginView key={slug ?? '__missing__'} slug={slug} />;
}
