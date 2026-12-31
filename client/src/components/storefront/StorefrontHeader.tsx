import type { VendorPublic } from '@shared/types';
import { useState } from 'react';
import { Link } from 'react-router';
import { getContrastTextColor, getSafeAccentColor, getStoreInitials } from '../../lib/theme';

interface StorefrontHeaderProps {
  vendor: VendorPublic;
  totalCount: number;
  inStockCount: number;
}

export function StorefrontHeader({ vendor, totalCount, inStockCount }: StorefrontHeaderProps) {
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  const accentColor = getSafeAccentColor(vendor.accent_color);
  const accentTextColor = getContrastTextColor(accentColor);
  const showLogo = Boolean(vendor.logo_url) && failedLogoUrl !== vendor.logo_url;

  const stockSummary =
    totalCount === 0
      ? 'Live price sheet'
      : inStockCount === totalCount
        ? `${totalCount} ${totalCount === 1 ? 'item' : 'items'} in stock`
        : `${inStockCount} of ${totalCount} in stock`;

  return (
    <header className="border-b border-stone-200/80 bg-white">
      <div className="h-1 w-full" style={{ backgroundColor: accentColor }} aria-hidden="true" />

      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {showLogo && vendor.logo_url ? (
            <img
              src={vendor.logo_url}
              alt={`${vendor.name} logo`}
              referrerPolicy="no-referrer"
              onError={() => setFailedLogoUrl(vendor.logo_url)}
              className="h-11 w-11 shrink-0 rounded-xl border border-stone-200 object-cover"
            />
          ) : (
            <span
              className="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold tracking-tight shadow-xs"
              style={{ backgroundColor: accentColor, color: accentTextColor }}
              aria-hidden="true"
            >
              {getStoreInitials(vendor.name)}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <h1 className="font-display truncate text-lg leading-tight font-extrabold tracking-tight text-stone-950">
              {vendor.name}
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-stone-500">
              <span
                className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              <span className="truncate">{stockSummary}</span>
            </p>
          </div>
        </div>

        <Link
          id="storefront-admin-link"
          to={`/${encodeURIComponent(vendor.slug)}/admin/login`}
          aria-label="Store Admin Login"
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-100 hover:text-stone-950"
        >
          <svg
            className="h-3.5 w-3.5 text-stone-500"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            aria-hidden="true"
          >
            <rect x="4.25" y="9" width="11.5" height="8" rx="2" />
            <path d="M6.75 9V6.75a3.25 3.25 0 0 1 6.5 0V9" strokeLinecap="round" />
          </svg>
          <span className="sm:hidden">Admin</span>
          <span className="hidden sm:inline">Store Admin</span>
        </Link>
      </div>
    </header>
  );
}
