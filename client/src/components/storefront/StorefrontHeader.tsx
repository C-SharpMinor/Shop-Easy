import type { VendorPublic } from '@shared/types';
import { useState } from 'react';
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
    <header className="border-b border-stone-200/85 bg-white">
      <div className="h-[3px] w-full" style={{ backgroundColor: accentColor }} aria-hidden="true" />

      <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3.5">
        {showLogo && vendor.logo_url ? (
          <img
            src={vendor.logo_url}
            alt={`${vendor.name} logo`}
            referrerPolicy="no-referrer"
            onError={() => setFailedLogoUrl(vendor.logo_url)}
            className="h-11 w-11 shrink-0 rounded-xl border border-stone-200/90 bg-stone-50 object-cover"
          />
        ) : (
          <span
            className="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold tracking-tight shadow-xs ring-1 ring-inset ring-black/8"
            style={{ backgroundColor: accentColor, color: accentTextColor }}
            aria-hidden="true"
          >
            {getStoreInitials(vendor.name)}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <h1 className="font-display truncate text-[1.0625rem] leading-tight font-extrabold tracking-[-0.02em] text-stone-950 sm:text-lg">
            {vendor.name}
          </h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-stone-600">
            <span
              className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                inStockCount > 0 || totalCount === 0
                  ? 'bg-emerald-500 ring-2 ring-emerald-500/20'
                  : 'bg-stone-400'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">{stockSummary}</span>
          </p>
        </div>
      </div>
    </header>
  );
}
