import { formatNaira } from '@shared/formatNaira';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import {
  hasAttemptedAutoRedirect,
  isStoredOrderConfirmation,
  loadLastOrderConfirmation,
  markAutoRedirectAttempted,
  type StoredOrderConfirmation,
} from '../lib/orderConfirmationStorage';
import { getSafeAccentColor } from '../lib/theme';

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy for restricted in-app webviews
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
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export function OrderSentPage() {
  const { slug } = useParams();
  const location = useLocation();

  const confirmation = useMemo<StoredOrderConfirmation | null>(() => {
    if (isStoredOrderConfirmation(location.state)) {
      return location.state;
    }
    return slug ? loadLastOrderConfirmation(slug) : null;
  }, [location.state, slug]);

  const [copiedTarget, setCopiedTarget] = useState<'summary' | 'bank' | null>(null);
  const [copyError, setCopyError] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!confirmation) {
      return;
    }

    document.title = `Order ${confirmation.orderCode} | ${confirmation.vendorName}`;

    return () => {
      document.title = 'ShopEasy — Live WhatsApp Price Sheets';
    };
  }, [confirmation]);

  useEffect(() => {
    if (!confirmation) {
      return;
    }

    if (hasAttemptedAutoRedirect(confirmation.orderCode)) {
      return;
    }

    const redirectTimer = window.setTimeout(() => {
      markAutoRedirectAttempted(confirmation.orderCode);
      window.location.href = confirmation.whatsappUrl;
    }, 450);

    return () => {
      window.clearTimeout(redirectTimer);
    };
  }, [confirmation]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async (text: string, target: 'summary' | 'bank') => {
    setCopyError(false);
    const ok = await copyTextToClipboard(text);
    if (!ok) {
      setCopyError(true);
      return;
    }

    setCopiedTarget(target);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedTarget(null);
      copyTimerRef.current = null;
    }, 2500);
  };

  if (!confirmation) {
    const storePath = slug ? `/${encodeURIComponent(slug)}` : '/';

    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12">
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-xs">
          <h1 className="font-display text-xl font-extrabold tracking-tight text-stone-950">
            No recent order found
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            Your order confirmation appears here right after you check out from the storefront.
          </p>
          <div className="mt-6">
            <Link
              id="order-sent-missing-back-store"
              to={storePath}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-stone-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
            >
              {slug ? 'Back to Store' : 'Go to ShopEasy Home'}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const accentColor = getSafeAccentColor(confirmation.accentColor);
  const storePath = `/${encodeURIComponent(slug ?? confirmation.slug)}`;

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 text-stone-900">
      <div className="h-1 w-full" style={{ backgroundColor: accentColor }} aria-hidden="true" />

      <main className="mx-auto w-full max-w-lg flex-1 space-y-4 px-4 py-6 sm:py-10">
        <section className="rounded-3xl border border-stone-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-700 uppercase">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <svg
                    className="h-3 w-3"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    aria-hidden="true"
                  >
                    <path d="M3.5 8.5 6.5 11.5 12.5 5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                Order Logged
              </p>
              <h1 className="font-display mt-1.5 text-2xl font-extrabold tracking-tight text-stone-950">
                {confirmation.orderCode}
              </h1>
              <p className="mt-0.5 text-sm text-stone-600">{confirmation.vendorName}</p>
            </div>

            <div className="shrink-0 rounded-2xl bg-stone-50 px-3.5 py-2 text-right">
              <p className="text-[11px] font-medium text-stone-500">Total</p>
              <p className="font-price text-lg font-extrabold tracking-tight text-stone-950">
                {formatNaira(confirmation.total)}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            <a
              id="order-sent-open-whatsapp"
              href={confirmation.whatsappUrl}
              className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-xs transition-all hover:bg-emerald-800 active:scale-[0.99]"
            >
              <svg
                className="h-5 w-5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <path
                  d="M20 11.5A8.5 8.5 0 0 1 7.6 19.05L4 20l1.05-3.45A8.5 8.5 0 1 1 20 11.5Z"
                  strokeLinejoin="round"
                />
                <path
                  d="M9.5 9.25c.2-.45.45-.45.7-.45h.45c.2 0 .45.05.6.45l.65 1.55c.1.25.05.5-.1.7l-.45.55a6.5 6.5 0 0 0 2.6 2.6l.55-.45c.2-.15.45-.2.7-.1l1.55.65c.4.15.45.4.45.6v.45c0 .25 0 .5-.45.7-.5.2-1.5.55-3.05-.05a10.4 10.4 0 0 1-4.65-4.65c-.6-1.55-.25-2.55-.05-3.05Z"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Open WhatsApp Now</span>
            </a>

            <button
              id="order-sent-copy-summary"
              type="button"
              onClick={() => handleCopy(confirmation.formattedSummary, 'summary')}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 text-sm font-semibold text-stone-900 transition-colors hover:border-stone-400 hover:bg-stone-50 active:scale-[0.99]"
            >
              {copiedTarget === 'summary' ? (
                <>
                  <svg
                    className="h-4 w-4 text-emerald-700"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    aria-hidden="true"
                  >
                    <path d="M4.5 10.5 8 14l7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="text-emerald-800">Order Summary Copied!</span>
                </>
              ) : (
                <>
                  <svg
                    className="h-4 w-4 text-stone-500"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    aria-hidden="true"
                  >
                    <rect x="7" y="7" width="9" height="10" rx="1.8" />
                    <path d="M5 13H4.8A1.8 1.8 0 0 1 3 11.2V4.8A1.8 1.8 0 0 1 4.8 3h6.4A1.8 1.8 0 0 1 13 4.8V5" />
                  </svg>
                  <span>Copy Order Summary</span>
                </>
              )}
            </button>

            {copyError ? (
              <p role="alert" className="text-center text-xs font-medium text-amber-800">
                Copy blocked by this browser — you can long-press and copy the summary below.
              </p>
            ) : null}

            <p className="pt-0.5 text-center text-xs leading-relaxed text-stone-500">
              Opening WhatsApp automatically. If it didn&apos;t open inside Instagram or your
              browser, tap <span className="font-semibold text-stone-700">Open WhatsApp Now</span>{' '}
              or copy your order summary above.
            </p>
          </div>
        </section>

        {confirmation.bankDetails.trim() ? (
          <section
            aria-label="Vendor bank transfer details"
            className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xs font-bold tracking-wider text-stone-500 uppercase">
                  Bank Transfer Details
                </h2>
                <p className="mt-1.5 text-sm font-semibold whitespace-pre-line text-stone-900">
                  {confirmation.bankDetails}
                </p>
              </div>
              <button
                id="order-sent-copy-bank"
                type="button"
                onClick={() => handleCopy(confirmation.bankDetails, 'bank')}
                className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-950"
              >
                {copiedTarget === 'bank' ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <p className="mt-2 text-xs text-stone-500">
              Send your WhatsApp message first so {confirmation.vendorName} can confirm your order.
            </p>
          </section>
        ) : null}

        <section
          aria-label="Itemized order summary"
          className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <h2 className="font-display text-xs font-bold tracking-wider text-stone-500 uppercase">
            Order Summary
          </h2>
          <pre className="mt-2.5 overflow-x-auto rounded-xl bg-stone-50 p-3.5 font-sans text-xs leading-relaxed whitespace-pre-wrap text-stone-800 select-all">
            {confirmation.formattedSummary}
          </pre>
        </section>

        <div className="pt-1 pb-4">
          <Link
            id="order-sent-back-store"
            to={storePath}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-stone-200 bg-white px-5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-950"
          >
            Back to {confirmation.vendorName}
          </Link>
        </div>
      </main>
    </div>
  );
}
