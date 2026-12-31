import { formatNaira } from '@shared/formatNaira';
import { Link } from 'react-router';

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Share one live price link',
    body: 'Put your ShopEasy link in your Instagram bio or WhatsApp status so buyers always see current Naira prices and stock.',
  },
  {
    number: '02',
    title: 'Buyers build their own cart',
    body: 'Customers pick items, choose a Lagos or waybill delivery zone, and see their exact total—no login required.',
  },
  {
    number: '03',
    title: 'Receive a clean WhatsApp invoice',
    body: 'Every order logs to your portal and opens straight in your WhatsApp chat, itemized and ready for transfer confirmation.',
  },
] as const;

export function LandingPage() {
  return (
    <div className="min-h-dvh bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200/80 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-5">
          <Link
            id="brand-home-link"
            to="/"
            className="flex items-center gap-2.5 text-stone-900 focus:outline-none"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-900 text-sm font-extrabold tracking-tight text-white shadow-xs">
              SE
            </span>
            <span className="font-display text-lg font-bold tracking-tight">ShopEasy</span>
          </Link>

          <Link
            id="header-demo-link"
            to="/demo-scents"
            className="inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-950"
          >
            Live Demo →
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-10 sm:py-16">
        <section className="space-y-5">
          <p className="text-xs font-semibold tracking-[0.14em] text-emerald-700 uppercase">
            Built for Nigerian WhatsApp &amp; IG Vendors
          </p>

          <h1 className="font-display text-[2rem] leading-[1.12] font-extrabold tracking-[-0.03em] text-stone-950 sm:text-[2.65rem]">
            Live Naira price sheets that order straight to WhatsApp.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-stone-600">
            Stop answering &ldquo;how much?&rdquo; all day. Share one mobile storefront where
            customers see live stock, add delivery fees, and send you a clean itemized order.
          </p>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <Link
              id="cta-open-demo-store"
              to="/demo-scents"
              className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-stone-900 px-5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-stone-800 active:scale-[0.99] sm:w-auto"
            >
              Open Demo Store (/demo-scents)
            </Link>

            <Link
              id="cta-vendor-admin"
              to="/demo-scents/admin/login"
              className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-stone-300 bg-white px-5 text-sm font-semibold text-stone-900 transition-all hover:border-stone-400 hover:bg-stone-100 active:scale-[0.99] sm:w-auto"
            >
              Vendor Admin Portal
            </Link>
          </div>
        </section>

        <section
          aria-label="Demo Store Details"
          className="mt-10 rounded-2xl border border-stone-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <div className="flex items-start justify-between gap-4 border-b border-stone-100 pb-4">
            <div>
              <p className="text-xs font-medium text-stone-500">Seeded Demo Store</p>
              <h2 className="mt-0.5 font-display text-lg font-bold tracking-tight text-stone-950">
                Velour Scents Lagos
              </h2>
            </div>
            <span className="shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              /demo-scents
            </span>
          </div>

          <dl
            className={`mt-4 grid gap-4 text-sm ${
              import.meta.env.VITE_HIDE_DEMO_PIN === 'true' ? 'grid-cols-1' : 'grid-cols-2'
            }`}
          >
            <div>
              <dt className="text-xs text-stone-500">Sample Price Format</dt>
              <dd className="font-price mt-1 font-semibold text-stone-900">
                {formatNaira(10000)} – {formatNaira(55000)}
              </dd>
            </div>
            {import.meta.env.VITE_HIDE_DEMO_PIN === 'true' ? null : (
              <div>
                <dt className="text-xs text-stone-500">Demo Admin PIN</dt>
                <dd className="font-price mt-1 font-mono font-semibold text-stone-900">123456</dd>
              </div>
            )}
          </dl>
        </section>

        <section aria-label="How ShopEasy Works" className="mt-10 space-y-6">
          <h2 className="font-display text-sm font-bold tracking-wide text-stone-500 uppercase">
            How it works
          </h2>

          <ol className="divide-y divide-stone-200 border-y border-stone-200">
            {WORKFLOW_STEPS.map((step) => (
              <li key={step.number} className="flex gap-4 py-5">
                <span className="font-price pt-0.5 text-sm font-bold text-stone-400">
                  {step.number}
                </span>
                <div className="space-y-1">
                  <h3 className="font-display text-base font-bold tracking-tight text-stone-900">
                    {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-stone-600">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="border-t border-stone-200/80 py-6">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-5 text-xs text-stone-500">
          <span>ShopEasy · WhatsApp Order-to-Invoice</span>
          <span>Lagos, NG</span>
        </div>
      </footer>
    </div>
  );
}
