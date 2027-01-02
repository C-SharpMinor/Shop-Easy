import type { VendorPublic } from '@shared/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router';
import { adminLogout, ApiError, fetchAdminSession } from '../../lib/api';
import { getContrastTextColor, getSafeAccentColor, getStoreInitials } from '../../lib/theme';
import type { AdminOutletContext } from './adminContext';

type SessionState =
  | { status: 'loading' }
  | { status: 'not_found' }
  | { status: 'error'; message: string }
  | { status: 'authenticated'; vendor: VendorPublic };

interface AdminLayoutViewProps {
  slug?: string;
}

function AdminLayoutView({ slug }: AdminLayoutViewProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const pathnameRef = useRef(location.pathname);

  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

  const [sessionState, setSessionState] = useState<SessionState>(() =>
    slug ? { status: 'loading' } : { status: 'not_found' },
  );
  const [reloadTick, setReloadTick] = useState(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmLogout) {
      return;
    }
    const timer = window.setTimeout(() => {
      setConfirmLogout(false);
    }, 4000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [confirmLogout]);

  useEffect(() => {
    if (!slug) {
      return;
    }

    const controller = new AbortController();

    fetchAdminSession(slug, controller.signal)
      .then(({ vendor }) => {
        setSessionState({ status: 'authenticated', vendor });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }

        if (error instanceof ApiError && error.status === 401) {
          navigate(`/${encodeURIComponent(slug)}/admin/login`, {
            replace: true,
            state: { from: pathnameRef.current },
          });
          return;
        }

        if (error instanceof ApiError && error.status === 403) {
          navigate(`/${encodeURIComponent(slug)}/admin/login`, {
            replace: true,
            state: {
              from: pathnameRef.current,
              notice: 'You are signed in to another store. Enter this store’s PIN to switch.',
            },
          });
          return;
        }

        if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
          setSessionState({ status: 'not_found' });
          return;
        }

        const message =
          error instanceof Error ? error.message : 'Unable to verify your admin session.';
        setSessionState({ status: 'error', message });
      });

    return () => {
      controller.abort();
    };
  }, [slug, reloadTick, navigate]);

  useEffect(() => {
    if (sessionState.status === 'authenticated') {
      document.title = `Admin — ${sessionState.vendor.name} | ShopEasy`;
    }
    return () => {
      document.title = 'ShopEasy — Live WhatsApp Price Sheets';
    };
  }, [sessionState]);

  const handleSetVendor = useCallback((next: VendorPublic) => {
    setSessionState({ status: 'authenticated', vendor: next });
  }, []);

  const handleRetry = useCallback(() => {
    setSessionState({ status: 'loading' });
    setReloadTick((tick) => tick + 1);
  }, []);

  const handleLogout = async () => {
    if (!slug || isLoggingOut) {
      return;
    }
    setConfirmLogout(false);
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await adminLogout(slug);
      navigate(`/${encodeURIComponent(slug)}/admin/login`, {
        replace: true,
        state: { notice: 'You have been signed out.' },
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not sign out right now. Check your connection and try again.';
      setLogoutError(`Sign out failed — you are still signed in on this device. ${message}`);
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (sessionState.status === 'loading') {
    return (
      <div className="min-h-dvh bg-stone-50" aria-busy="true" aria-label="Verifying admin session">
        <div className="border-b border-stone-200/85 bg-white">
          <div className="h-[3px] w-full bg-stone-200" />
          <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 animate-pulse rounded-xl bg-stone-200" />
              <div className="space-y-1.5">
                <div className="h-4 w-32 animate-pulse rounded bg-stone-200" />
                <div className="h-3 w-20 animate-pulse rounded bg-stone-100" />
              </div>
            </div>
            <div className="h-11 w-20 animate-pulse rounded-xl bg-stone-100" />
          </div>
        </div>
        <main className="mx-auto max-w-2xl space-y-3 px-4 py-6">
          <div className="h-24 w-full animate-pulse rounded-2xl bg-white" />
          <div className="h-40 w-full animate-pulse rounded-2xl bg-white" />
        </main>
      </div>
    );
  }

  if (sessionState.status === 'not_found' || !slug) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12">
        <div className="surface-card-elevated rounded-3xl p-6 text-center">
          <p className="text-xs font-semibold tracking-widest text-stone-500 uppercase">404</p>
          <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-stone-950">
            Store not found
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            We couldn&apos;t find an admin portal for{' '}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-stone-900">
              /{slug ?? ''}
            </code>
            .
          </p>
          <div className="mt-6">
            <Link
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

  if (sessionState.status === 'error') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12">
        <div className="surface-card-elevated rounded-3xl p-6 text-center">
          <p className="text-xs font-semibold tracking-widest text-amber-700 uppercase">
            Connection issue
          </p>
          <h1 className="font-display mt-2 text-xl font-extrabold tracking-tight text-stone-950">
            Couldn&apos;t verify session
          </h1>
          <p className="mt-2 text-sm text-stone-600">{sessionState.message}</p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              id="admin-session-retry-button"
              type="button"
              onClick={handleRetry}
              className="focus-ring inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
            >
              Try Again
            </button>
            <Link
              to={`/${encodeURIComponent(slug)}/admin/login`}
              className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-stone-200 bg-white px-4 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50"
            >
              Go to PIN Login
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const { vendor } = sessionState;
  const accentColor = getSafeAccentColor(vendor.accent_color);
  const accentText = getContrastTextColor(accentColor);
  const showLogo = Boolean(vendor.logo_url) && failedLogoUrl !== vendor.logo_url;
  const encodedSlug = encodeURIComponent(vendor.slug);

  const navItems = [
    {
      id: 'admin-nav-orders',
      to: `/${encodedSlug}/admin/orders`,
      label: 'Orders',
      icon: (
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.85"
          aria-hidden="true"
        >
          <path d="M7 5h10a2 2 0 0 1 2 2v12l-3-2-2 2-2-2-2 2-2-2-3 2V7a2 2 0 0 1 2-2Z" strokeLinejoin="round" />
          <path d="M9.5 10h5M9.5 13.5h3.5" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      id: 'admin-nav-products',
      to: `/${encodedSlug}/admin/products`,
      label: 'Products',
      icon: (
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.85"
          aria-hidden="true"
        >
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
        </svg>
      ),
    },
    {
      id: 'admin-nav-settings',
      to: `/${encodedSlug}/admin/settings`,
      label: 'Settings',
      icon: (
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.85"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="3" />
          <path
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 text-stone-900">
      <header className="sticky top-0 z-20 border-b border-stone-200/85 bg-white/95 backdrop-blur-md">
        <div className="h-[3px] w-full" style={{ backgroundColor: accentColor }} aria-hidden="true" />

        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2.5 px-4 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {showLogo && vendor.logo_url ? (
              <img
                src={vendor.logo_url}
                alt={`${vendor.name} logo`}
                referrerPolicy="no-referrer"
                onError={() => setFailedLogoUrl(vendor.logo_url)}
                className="h-9 w-9 shrink-0 rounded-xl border border-stone-200/90 bg-stone-50 object-cover"
              />
            ) : (
              <span
                className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold tracking-tight shadow-2xs ring-1 ring-inset ring-black/8"
                style={{ backgroundColor: accentColor, color: accentText }}
                aria-hidden="true"
              >
                {getStoreInitials(vendor.name)}
              </span>
            )}

            <div className="min-w-0 flex-1">
              <p className="font-display truncate text-sm leading-tight font-extrabold tracking-[-0.015em] text-stone-950">
                {vendor.name}
              </p>
              <p className="text-[11px] font-medium text-stone-500">Admin Portal</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {confirmLogout || isLoggingOut ? (
              <>
                <button
                  id="admin-header-logout-confirm"
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => void handleLogout()}
                  className="focus-ring inline-flex min-h-11 items-center rounded-xl bg-rose-600 px-3 text-xs font-bold whitespace-nowrap text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
                >
                  {isLoggingOut ? 'Signing out...' : 'Sign out'}
                </button>
                {!isLoggingOut ? (
                  <button
                    id="admin-header-logout-cancel"
                    type="button"
                    aria-label="Cancel sign out"
                    onClick={() => setConfirmLogout(false)}
                    className="focus-ring flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-950"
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
              </>
            ) : (
              <>
                <Link
                  id="admin-header-view-store"
                  to={`/${encodedSlug}`}
                  className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-100 hover:text-stone-950"
                >
                  Store
                </Link>

                <button
                  id="admin-header-logout"
                  type="button"
                  aria-label="Log out"
                  title="Log out"
                  onClick={() => setConfirmLogout(true)}
                  className="focus-ring flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.85"
                    aria-hidden="true"
                  >
                    <path
                      d="M7.5 3.75H5.25A1.75 1.75 0 0 0 3.5 5.5v9a1.75 1.75 0 0 0 1.75 1.75H7.5M12.75 6.5l3.75 3.5-3.75 3.5M7.75 10h8.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-4 pb-24">
        {logoutError ? (
          <div
            id="admin-logout-error"
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-relaxed font-medium text-rose-900"
          >
            <span className="min-w-0 flex-1">{logoutError}</span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={handleLogout}
                className="focus-ring inline-flex min-h-11 items-center rounded-xl bg-rose-700 px-3 text-xs font-bold text-white transition-colors hover:bg-rose-800 disabled:opacity-50"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => setLogoutError(null)}
                className="focus-ring inline-flex min-h-11 items-center rounded-xl px-2.5 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100"
              >
                Dismiss
              </button>
            </div>
          </div>
        ) : null}

        <Outlet context={{ vendor, setVendor: handleSetVendor } satisfies AdminOutletContext} />
      </main>

      <nav
        aria-label="Vendor admin navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-(--shadow-bar) backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-3">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              id={item.id}
              to={item.to}
              className={({ isActive }) =>
                `focus-ring relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-stone-950' : 'text-stone-500 hover:text-stone-800'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <span
                      className="absolute inset-x-6 top-0 h-[2.5px] rounded-b-full"
                      style={{ backgroundColor: accentColor }}
                      aria-hidden="true"
                    />
                  ) : null}
                  {item.icon}
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function AdminLayout() {
  const { slug } = useParams();
  return <AdminLayoutView key={slug ?? '__missing__'} slug={slug} />;
}
