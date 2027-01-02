import { formatNaira } from '@shared/formatNaira';
import { useState } from 'react';
import { Link } from 'react-router';

interface NicheSampleItem {
  name: string;
  detail: string;
  priceNgn: number;
  qty: number;
  inStock: boolean;
}

interface NicheSample {
  id: 'perfumes' | 'cakes' | 'skincare' | 'fashion';
  label: string;
  storeName: string;
  slugPreview: string;
  orderCode: string;
  buyerName: string;
  deliveryZone: string;
  deliveryFeeNgn: number;
  pickupLabel: string;
  note: string;
  items: readonly NicheSampleItem[];
}

const NICHE_SAMPLES: readonly NicheSample[] = [
  {
    id: 'perfumes',
    label: 'Perfumes',
    storeName: 'Velour Scents Lagos',
    slugPreview: 'shopeasy.ng/demo-scents',
    orderCode: 'ORD-1042',
    buyerName: 'Adaeze O.',
    deliveryZone: 'Lekki Phase 1',
    deliveryFeeNgn: 3500,
    pickupLabel: 'Lekki Studio Pickup',
    note: 'Gift-wrap the 100ml bottle please',
    items: [
      { name: 'Oud Royale 100ml EDP', detail: 'Eau de Parfum', priceNgn: 45000, qty: 1, inStock: true },
      { name: 'Amber Vanilla Travel Oil', detail: '15ml Roll-on', priceNgn: 12500, qty: 2, inStock: true },
      { name: 'Saffron Mist Discovery Set', detail: 'Sold out today', priceNgn: 28000, qty: 0, inStock: false },
    ],
  },
  {
    id: 'cakes',
    label: 'Cakes',
    storeName: 'Crumb & Butter Yaba',
    slugPreview: 'shopeasy.ng/crumb-butter',
    orderCode: 'ORD-2190',
    buyerName: 'Tunde A.',
    deliveryZone: 'Victoria Island',
    deliveryFeeNgn: 4000,
    pickupLabel: 'Yaba Bakery Pickup',
    note: 'Write "Happy 30th Kemi" in gold icing',
    items: [
      { name: '6" Red Velvet Bento Cake', detail: 'Cream cheese frosting', priceNgn: 26000, qty: 1, inStock: true },
      { name: 'Salted Caramel Cupcakes', detail: 'Box of 6', priceNgn: 14500, qty: 1, inStock: true },
      { name: 'Fudge Brownie Slab', detail: 'Back Friday', priceNgn: 18000, qty: 0, inStock: false },
    ],
  },
  {
    id: 'skincare',
    label: 'Skincare',
    storeName: 'Nura Botanicals Abuja',
    slugPreview: 'shopeasy.ng/nura-skin',
    orderCode: 'ORD-3084',
    buyerName: 'Zainab M.',
    deliveryZone: 'Wuse II / Maitama',
    deliveryFeeNgn: 2500,
    pickupLabel: 'Wuse Showroom Pickup',
    note: 'Deliver before 4pm security gate close',
    items: [
      { name: 'Shea & Niacinamide Body Butter', detail: '250g Whipped Jar', priceNgn: 16500, qty: 1, inStock: true },
      { name: 'Hibiscus Brightening Toner', detail: '150ml Bottle', priceNgn: 13000, qty: 1, inStock: true },
      { name: 'Raw Black Soap Paste', detail: 'Restocking', priceNgn: 9500, qty: 0, inStock: false },
    ],
  },
  {
    id: 'fashion',
    label: 'Fashion',
    storeName: 'Atelier Kora RTW',
    slugPreview: 'shopeasy.ng/atelier-kora',
    orderCode: 'ORD-4418',
    buyerName: 'Chidinma E.',
    deliveryZone: 'Ikeja GRA',
    deliveryFeeNgn: 3000,
    pickupLabel: 'Surulere Fitting Pickup',
    note: 'Size 10, emerald colourway',
    items: [
      { name: 'Adire Silk Two-Piece Set', detail: 'Ready to ship', priceNgn: 58000, qty: 1, inStock: true },
      { name: 'Handwoven Raffia Clutch', detail: 'Natural tan', priceNgn: 22000, qty: 1, inStock: true },
      { name: 'Linen Boubou Maxi', detail: 'Sold out', priceNgn: 65000, qty: 0, inStock: false },
    ],
  },
];

const SETUP_STEPS = [
  {
    step: '1',
    time: 'Hour 1',
    title: 'Send your price list and delivery zones',
    body: 'Share your items, photos, Lagos or interstate delivery rates, and bank transfer details. Your storefront is set up and ready within 24 hours.',
  },
  {
    step: '2',
    time: 'Every day',
    title: 'Drop one link in your Instagram bio and WhatsApp status',
    body: 'Buyers browse live Naira prices with no login, tap what is in stock, pick their delivery area, and send a totaled order straight into your WhatsApp.',
  },
  {
    step: '3',
    time: 'In 3 seconds',
    title: 'Flip stock or update prices with your 6-digit PIN',
    body: 'Market cost changed this morning? Unlock your mobile admin with a 6-digit PIN, edit the Naira price inline, or mark sold-out items in one tap.',
  },
] as const;

const VENDOR_ANSWERS = [
  {
    question: 'Do you take a cut of my sales?',
    answer:
      'Zero percent. There is no payment gateway holding your funds for T+1 settlement. Buyers see your bank details on the confirmation screen and transfer straight to your GTBank, Moniepoint, OPay, or Zenith account.',
  },
  {
    question: 'Does it work properly inside Instagram’s browser?',
    answer:
      'Built specifically for Instagram and WhatsApp in-app browsers on Nigerian 3G/4G data. Product photos compress automatically to load fast, and every checkout includes a one-tap WhatsApp fallback and copyable order slip.',
  },
  {
    question: 'How do I hand off orders to my dispatch rider?',
    answer:
      'Every logged order in your admin portal has a one-tap Copy Rider Details button—formatted with buyer name, phone number, drop-off address, and package count ready to paste to your bike rider.',
  },
  {
    question: 'Can I track how much I actually made today?',
    answer:
      'Yes. When a customer sends their transfer receipt on WhatsApp, tap Mark Paid in your order log. Your daily Lagos-time (WAT) paid revenue updates immediately without spreadsheets.',
  },
] as const;

function buildInitialQuantities(): Record<NicheSample['id'], number[]> {
  return {
    perfumes: NICHE_SAMPLES[0].items.map((item) => item.qty),
    cakes: NICHE_SAMPLES[1].items.map((item) => item.qty),
    skincare: NICHE_SAMPLES[2].items.map((item) => item.qty),
    fashion: NICHE_SAMPLES[3].items.map((item) => item.qty),
  };
}

export function LandingPage() {
  const [activeNicheId, setActiveNicheId] = useState<NicheSample['id']>('perfumes');
  const [fulfillmentMode, setFulfillmentMode] = useState<'delivery' | 'pickup'>('delivery');
  const [quantitiesByNiche, setQuantitiesByNiche] =
    useState<Record<NicheSample['id'], number[]>>(buildInitialQuantities);

  const sample = NICHE_SAMPLES.find((entry) => entry.id === activeNicheId) ?? NICHE_SAMPLES[0];
  const currentQuantities = quantitiesByNiche[sample.id];
  const hydratedItems = sample.items.map((item, index) => ({
    ...item,
    qty: item.inStock ? (currentQuantities[index] ?? item.qty) : 0,
  }));
  const activeItems = hydratedItems.filter((item) => item.inStock && item.qty > 0);
  const totalUnitCount = activeItems.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = activeItems.reduce((sum, item) => sum + item.priceNgn * item.qty, 0);
  const deliveryFee = fulfillmentMode === 'delivery' ? sample.deliveryFeeNgn : 0;
  const grandTotal = subtotal + deliveryFee;
  const hideDemoPin = import.meta.env.VITE_HIDE_DEMO_PIN === 'true';
  const adminCtaLabel = hideDemoPin
    ? 'Preview Vendor Admin'
    : 'Preview Vendor Admin — PIN: 123456';

  function updateItemQty(itemIndex: number, nextQty: number) {
    const clamped = Math.max(0, Math.min(9, nextQty));
    setQuantitiesByNiche((prev) => {
      const currentList = [...prev[sample.id]];
      const item = sample.items[itemIndex];
      if (!item || !item.inStock) return prev;

      const nextList = currentList.map((qty, idx) => (idx === itemIndex ? clamped : qty));
      const nextActiveUnits = nextList.reduce(
        (sum, qty, idx) => (sample.items[idx]?.inStock ? sum + qty : sum),
        0,
      );
      if (nextActiveUnits < 1) return prev;

      return {
        ...prev,
        [sample.id]: nextList,
      };
    });
  }

  return (
    <div className="min-h-dvh bg-[#fafaf8] text-[#141413]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#e6e4df] bg-[#fafaf8]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            id="brand-home-link"
            to="/"
            className="focus-ring flex items-center gap-2.5 rounded-xl py-1 text-[#141413]"
          >
            <span className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#141413] text-xs font-extrabold tracking-tight text-white">
              SE
            </span>
            <div className="leading-none">
              <span className="font-display block text-base font-extrabold tracking-[-0.025em]">
                ShopEasy
              </span>
              <span className="mt-0.5 block text-[11px] font-medium text-[#63615c]">
                WhatsApp Price Sheets
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              id="header-admin-link"
              to="/demo-scents/admin/login"
              className="focus-ring hidden min-h-11 items-center rounded-xl border border-[#dedbd4] bg-white px-3.5 text-xs font-semibold text-[#2d2c29] transition-colors hover:border-[#c9c5bc] hover:bg-[#f2f0eb] sm:inline-flex"
            >
              Vendor Admin
            </Link>
            <Link
              id="header-demo-link"
              to="/demo-scents"
              className="focus-ring inline-flex min-h-11 items-center rounded-xl bg-[#141413] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#2a2927] sm:px-4"
            >
              Try Demo Store
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero + Interactive Live Order Artifact */}
        <section className="border-b border-[#e6e4df]">
          <div className="mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-6 sm:pt-12 sm:pb-16 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-11">
            {/* Left Editorial Pitch */}
            <div className="lg:col-span-6">
              <h1 className="font-display text-[2.375rem] leading-[1.03] font-extrabold tracking-[-0.04em] text-balance text-[#141413] sm:text-[3.35rem] lg:text-[3.85rem]">
                Turn &ldquo;DM for price&rdquo; into totaled orders inside your WhatsApp.
              </h1>

              <p className="mt-5 max-w-[48ch] text-base leading-[1.58] text-[#4a4945] sm:text-[17px]">
                Give Nigerian Instagram and WhatsApp buyers one fast price-sheet link where they
                check live stock, add their delivery zone, and send a clean, itemized Naira invoice
                straight to your chat—with zero payment gateway fees.
              </p>

              {/* Primary & Secondary Demo CTAs */}
              <div className="mt-7 flex flex-col gap-3 sm:max-w-md">
                <Link
                  id="cta-open-demo-store"
                  to="/demo-scents"
                  className="focus-ring inline-flex min-h-13 w-full items-center justify-center gap-2.5 rounded-xl bg-[#0b6e4f] px-5 text-[15px] font-bold text-white transition-colors hover:bg-[#08583f] active:scale-[0.99]"
                >
                  <span>Try the Live Demo Store</span>
                  <svg
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path
                      d="M4.5 10h11m0 0-4-4m4 4-4 4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Link>

                <Link
                  id="cta-vendor-admin"
                  to="/demo-scents/admin/login"
                  className="focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#c9c5bc] bg-white px-4 text-[13.5px] font-semibold whitespace-nowrap text-[#141413] shadow-[0_1px_2px_rgb(20_20_19/0.04)] transition-colors hover:border-[#141413] hover:bg-[#f2f0eb] active:scale-[0.99] sm:text-sm"
                >
                  <svg
                    className="h-4 w-4 shrink-0 text-[#4a4945]"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    aria-hidden="true"
                  >
                    <rect x="4.25" y="9" width="11.5" height="8" rx="2" />
                    <path d="M6.75 9V6.75a3.25 3.25 0 0 1 6.5 0V9" strokeLinecap="round" />
                  </svg>
                  <span className="font-price">{adminCtaLabel}</span>
                </Link>
              </div>

              {/* Ruled Editorial Ledger Strip (quiet unboxed table rhythm) */}
              <dl className="mt-8 grid grid-cols-3 divide-x divide-[#dedbd4] border-y border-[#dedbd4] py-3.5 sm:max-w-md">
                <div className="pr-3">
                  <dt className="text-[11px] font-semibold text-[#63615c]">Gateway fees</dt>
                  <dd className="font-price mt-0.5 text-lg font-extrabold tracking-[-0.02em] text-[#141413] sm:text-xl">
                    {formatNaira(0)}
                  </dd>
                </div>
                <div className="px-3">
                  <dt className="text-[11px] font-semibold text-[#63615c]">Store setup</dt>
                  <dd className="font-price mt-0.5 text-lg font-extrabold tracking-[-0.02em] text-[#141413] sm:text-xl">
                    24 hours
                  </dd>
                </div>
                <div className="pl-3">
                  <dt className="text-[11px] font-semibold text-[#63615c]">Price updates</dt>
                  <dd className="font-price mt-0.5 text-lg font-extrabold tracking-[-0.02em] text-[#141413] sm:text-xl">
                    1-tap PIN
                  </dd>
                </div>
              </dl>
            </div>

            {/* Right Memorable Centerpiece: High-Contrast Live Price-Sheet Ledger -> WhatsApp Slip */}
            <div className="mt-9 lg:col-span-6 lg:mt-0">
              <div
                id="landing-live-ledger"
                className="rounded-3xl bg-[#141413] p-3.5 text-white shadow-[0_4px_12px_-2px_rgb(12_10_9/0.06),0_1px_3px_rgb(12_10_9/0.04)] sm:p-4"
              >
                {/* Chassis Header + Niche Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2.5">
                  <span className="font-display text-xs font-extrabold tracking-[-0.01em] text-white">
                    Interactive Live Price Sheet
                  </span>
                  <span className="text-[11px] font-medium text-[#c9c6be]">
                    Tap + / &minus; to test WhatsApp total
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label="Preview ShopEasy across Nigerian store types"
                  className="grid grid-cols-4 gap-2"
                >
                  {NICHE_SAMPLES.map((niche) => {
                    const selected = niche.id === sample.id;
                    return (
                      <button
                        key={niche.id}
                        id={`landing-niche-${niche.id}`}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveNicheId(niche.id)}
                        className={`focus-ring flex min-h-11 items-center justify-center rounded-xl px-2 text-xs font-bold transition-colors ${
                          selected
                            ? 'bg-[#fafaf8] text-[#141413]'
                            : 'bg-white/10 text-[#e6e4df] hover:bg-white/16 hover:text-white'
                        }`}
                      >
                        {niche.label}
                      </button>
                    );
                  })}
                </div>

                {/* Sheet 1: Crisp White Buyer Price Sheet */}
                <div className="mt-3 overflow-hidden rounded-2xl border border-white/10 bg-white text-[#141413]">
                  <div className="flex items-center justify-between gap-2 border-b border-[#e6e4df] bg-[#fafaf8] px-3.5 py-2.5 sm:px-4">
                    <div className="min-w-0">
                      <p className="font-display truncate text-[13px] font-extrabold tracking-[-0.015em] text-[#141413]">
                        {sample.storeName}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#63615c]">
                        {sample.slugPreview}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#0b6e4f]/25 bg-[#ecf7f2] px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[#08523b]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#0b6e4f]" aria-hidden="true" />
                      Live stock
                    </span>
                  </div>

                  <ul className="divide-y divide-[#e6e4df] px-3.5 sm:px-4">
                    {hydratedItems.map((item, index) => {
                      const isSoleRemainingUnit =
                        item.inStock && item.qty === 1 && totalUnitCount === 1;

                      return (
                        <li
                          key={item.name}
                          className="flex items-center justify-between gap-3 py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p
                              className={`line-clamp-2 text-[13px] leading-snug font-bold ${
                                item.inStock ? 'text-[#141413]' : 'text-[#63615c] line-through'
                              }`}
                            >
                              {item.name}
                            </p>
                            <div className="mt-0.5 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-1.5">
                              <span
                                className={`font-price text-[13px] font-extrabold ${
                                  item.inStock ? 'text-[#0b6e4f]' : 'text-[#63615c]'
                                }`}
                              >
                                {formatNaira(item.priceNgn)}
                              </span>
                              <span className="text-[11px] text-[#63615c]">
                                <span className="hidden sm:inline" aria-hidden="true">
                                  &middot;{' '}
                                </span>
                                {item.detail}
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0">
                            {!item.inStock ? (
                              <span className="inline-flex min-h-11 min-w-[116px] items-center justify-center rounded-xl border border-[#e6e4df] bg-[#f2f0eb] px-3 text-[11px] font-semibold whitespace-nowrap text-[#63615c]">
                                Sold out
                              </span>
                            ) : item.qty === 0 ? (
                              <button
                                id={`landing-item-add-${sample.id}-${index}`}
                                type="button"
                                onClick={() => updateItemQty(index, 1)}
                                aria-label={`Add ${item.name} to sample order`}
                                className="focus-ring inline-flex min-h-11 min-w-[116px] items-center justify-center gap-1.5 rounded-xl border border-[#141413] bg-white px-3 text-xs font-bold text-[#141413] transition-colors hover:bg-[#f2f0eb]"
                              >
                                <span>Add</span>
                                <span aria-hidden="true">+</span>
                              </button>
                            ) : (
                              <div className="inline-flex h-11 min-w-[116px] items-center justify-between overflow-hidden rounded-xl border border-[#dedbd4] bg-[#fafaf8]">
                                <button
                                  id={`landing-item-dec-${sample.id}-${index}`}
                                  type="button"
                                  disabled={isSoleRemainingUnit}
                                  onClick={() => updateItemQty(index, item.qty - 1)}
                                  aria-label={
                                    isSoleRemainingUnit
                                      ? 'Keep at least one item in sample order'
                                      : `Decrease quantity of ${item.name}`
                                  }
                                  className="focus-ring flex h-11 w-11 items-center justify-center border-r border-[#e6e4df] text-sm font-bold text-[#141413] transition-colors hover:bg-[#f2f0eb] disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  &minus;
                                </button>
                                <span
                                  aria-live="polite"
                                  aria-atomic="true"
                                  className="font-price min-w-7 px-1 text-center text-xs font-extrabold text-[#141413]"
                                >
                                  {item.qty}
                                </span>
                                <button
                                  id={`landing-item-inc-${sample.id}-${index}`}
                                  type="button"
                                  disabled={item.qty >= 9}
                                  onClick={() => updateItemQty(index, item.qty + 1)}
                                  aria-label={`Increase quantity of ${item.name}`}
                                  className="focus-ring flex h-11 w-11 items-center justify-center bg-[#141413] text-sm font-bold text-white transition-colors hover:bg-[#2d2c29] disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  +
                                </button>
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Interactive Fulfillment Zone Toggle inside Preview */}
                  <div className="border-t border-[#e6e4df] bg-[#fafaf8] px-3.5 py-2.5 sm:px-4">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        id="landing-preview-delivery"
                        type="button"
                        aria-pressed={fulfillmentMode === 'delivery'}
                        onClick={() => setFulfillmentMode('delivery')}
                        className={`focus-ring flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs font-semibold transition-colors ${
                          fulfillmentMode === 'delivery'
                            ? 'border-[#141413] bg-[#141413] text-white'
                            : 'border-[#dedbd4] bg-white text-[#4a4945] hover:border-[#141413] hover:text-[#141413]'
                        }`}
                      >
                        <span className="truncate">{sample.deliveryZone}</span>
                        <span className="font-price shrink-0 font-bold">
                          {formatNaira(sample.deliveryFeeNgn)}
                        </span>
                      </button>

                      <button
                        id="landing-preview-pickup"
                        type="button"
                        aria-pressed={fulfillmentMode === 'pickup'}
                        onClick={() => setFulfillmentMode('pickup')}
                        className={`focus-ring flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs font-semibold transition-colors ${
                          fulfillmentMode === 'pickup'
                            ? 'border-[#141413] bg-[#141413] text-white'
                            : 'border-[#dedbd4] bg-white text-[#4a4945] hover:border-[#141413] hover:text-[#141413]'
                        }`}
                      >
                        <span className="truncate">Store Pickup</span>
                        <span
                          className={`shrink-0 font-bold ${
                            fulfillmentMode === 'pickup' ? 'text-[#ecf7f2]' : 'text-[#0b6e4f]'
                          }`}
                        >
                          Free
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Handoff Divider inside Dark Chassis */}
                <div className="flex items-center justify-between gap-2 px-1 py-2 text-[11px] font-semibold text-[#c9c6be]">
                  <span className="inline-flex items-center gap-1.5">
                    <svg
                      className="h-3.5 w-3.5 shrink-0 text-[#10966b]"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path
                        d="M8 2.5v11m0 0-3.5-3.5M8 13.5l3.5-3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Lands in your WhatsApp pre-totaled</span>
                  </span>
                  <span className="font-price text-white">
                    {totalUnitCount} {totalUnitCount === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {/* Sheet 2: Resulting WhatsApp Order Slip */}
                <div
                  aria-live="polite"
                  className="rounded-2xl border border-[#0b6e4f]/30 bg-[#ecf7f2] p-3.5 text-xs text-[#112a21]"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#0b6e4f]/15 pb-2">
                    <span className="font-display text-[13px] font-extrabold tracking-[-0.015em] text-[#08523b]">
                      WhatsApp Order ({sample.orderCode})
                    </span>
                    <span className="font-price rounded-md bg-white/90 px-2 py-0.5 text-[11px] font-bold text-[#08523b]">
                      {sample.buyerName}
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1 text-[12.5px] leading-snug">
                    {activeItems.map((item) => (
                      <div key={item.name} className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 truncate font-medium">
                          <span className="font-price font-extrabold text-[#08523b]">
                            {item.qty}&times;
                          </span>{' '}
                          {item.name}
                        </span>
                        <span className="font-price shrink-0 font-bold text-[#112a21]">
                          {formatNaira(item.priceNgn * item.qty)}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-baseline justify-between gap-3 text-[#2d5446]">
                      <span className="truncate">
                        {fulfillmentMode === 'delivery'
                          ? `Delivery (${sample.deliveryZone})`
                          : sample.pickupLabel}
                      </span>
                      <span className="font-price shrink-0 font-semibold">
                        {deliveryFee === 0 ? 'Free' : formatNaira(deliveryFee)}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 text-[11px] leading-snug text-[#2d5446]">
                    Note: &ldquo;{sample.note}&rdquo;
                  </p>

                  <div className="mt-2.5 flex items-baseline justify-between border-t border-[#0b6e4f]/20 pt-2">
                    <span className="text-xs font-extrabold tracking-[-0.01em] text-[#08523b]">
                      Total Due
                    </span>
                    <span className="font-price shrink-0 text-lg font-extrabold tracking-[-0.025em] text-[#08523b] sm:text-xl">
                      {formatNaira(grandTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Real Vendor Reality — Unread DMs vs Structured Order Slip */}
        <section className="border-b border-[#e6e4df] bg-white py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl leading-[1.15] font-extrabold tracking-[-0.03em] text-[#141413] sm:text-3xl">
                Buyers ghost when ordering feels like an interview.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-[#4a4945]">
                Every hour spent replying &ldquo;still available&rdquo; and calculating Lekki vs.
                mainland rider fees in DMs is an hour a ready buyer gets distracted and moves on.
              </p>
            </div>

            <div className="mt-8 grid gap-4 lg:grid-cols-2 lg:gap-6">
              {/* Before: The DM Bottleneck */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#e6e4df] bg-[#fafaf8] p-5">
                <div>
                  <div className="flex items-start justify-between gap-2.5 border-b border-[#e6e4df] pb-3">
                    <h3 className="font-display text-base leading-snug font-bold text-[#141413]">
                      Selling through &ldquo;DM for price&rdquo;
                    </h3>
                    <span className="shrink-0 rounded-full bg-[#eceae4] px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[#575550]">
                      Slow &amp; manual
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5 text-xs">
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[#e6e4df] bg-white px-3.5 py-2.5 text-[#2d2c29]">
                      Hi sis, how much is the first slide and second slide?
                    </div>
                    <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#eceae4] px-3.5 py-2.5 text-[#2d2c29]">
                      First slide is {formatNaira(45000)}, second one just finished this afternoon.
                    </div>
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[#e6e4df] bg-white px-3.5 py-2.5 text-[#2d2c29]">
                      Okay how much is delivery to Ajah? Send account details.
                    </div>
                  </div>
                </div>

                <p className="mt-5 border-t border-[#e6e4df] pt-3 text-xs leading-relaxed text-[#63615c]">
                  Result: 35 minutes between replies, wrong totals, and lost evening orders while
                  you are offline.
                </p>
              </div>

              {/* After: ShopEasy Handoff */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#0b6e4f]/30 bg-[#ecf7f2]/55 p-5">
                <div>
                  <div className="flex items-start justify-between gap-2.5 border-b border-[#0b6e4f]/15 pb-3">
                    <h3 className="font-display text-base leading-snug font-bold text-[#141413]">
                      Selling with your ShopEasy link
                    </h3>
                    <span className="shrink-0 rounded-full bg-[#0b6e4f] px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white">
                      Ready for transfer
                    </span>
                  </div>

                  <ul className="mt-4 space-y-3 text-sm text-[#1f2e28]">
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#0b6e4f]" aria-hidden="true" />
                      <span>
                        Sold-out items are automatically blocked so buyers only select what you
                        actually have on ground.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#0b6e4f]" aria-hidden="true" />
                      <span>
                        Island, Mainland, Abuja, or Waybill delivery fees add themselves cleanly
                        before the chat even opens.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#0b6e4f]" aria-hidden="true" />
                      <span>
                        Every order saves to your private admin log with an order code so nothing
                        gets buried in WhatsApp chats.
                      </span>
                    </li>
                  </ul>
                </div>

                <p className="mt-5 border-t border-[#0b6e4f]/15 pt-3 text-xs font-medium text-[#08523b]">
                  Result: You open WhatsApp to a complete order code, drop-off address, and exact
                  Naira total.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Genuine Chronological Sequence — Live in 24 Hours */}
        <section className="border-b border-[#e6e4df] py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl leading-[1.15] font-extrabold tracking-[-0.03em] text-[#141413] sm:text-3xl">
                Live in 24 hours, run entirely from your phone.
              </h2>
            </div>

            <ol className="mt-8 grid gap-4 lg:grid-cols-3 lg:gap-6">
              {SETUP_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="flex flex-col justify-between rounded-2xl border border-[#e6e4df] bg-white p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-price inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#141413] text-xs font-extrabold text-white">
                        {item.step}
                      </span>
                      <span className="rounded-full bg-[#f2f0eb] px-2.5 py-1 text-[11px] font-semibold text-[#575550]">
                        {item.time}
                      </span>
                    </div>

                    <h3 className="font-display mt-4 text-base leading-snug font-bold tracking-[-0.015em] text-[#141413]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#4a4945]">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Section 4: Economics & Operations Ledger */}
        <section className="border-b border-[#e6e4df] bg-white py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl leading-[1.15] font-extrabold tracking-[-0.03em] text-[#141413] sm:text-3xl">
                Your money hits your bank account directly.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-[#4a4945]">
                Designed around how Nigerian social commerce actually operates—bank transfers,
                changing market prices, and same-day bike dispatch.
              </p>
            </div>

            <div className="mt-8 overflow-hidden rounded-2xl border border-[#e6e4df] bg-[#fafaf8] lg:grid lg:grid-cols-2">
              {VENDOR_ANSWERS.map((entry, index) => (
                <article
                  key={entry.question}
                  className={`p-5 sm:p-6 ${
                    index > 0 ? 'border-t border-[#e6e4df]' : ''
                  } ${index === 1 ? 'lg:border-t-0' : ''} ${
                    index % 2 === 1 ? 'lg:border-l lg:border-[#e6e4df]' : ''
                  }`}
                >
                  <h3 className="font-display text-base font-bold tracking-[-0.015em] text-[#141413]">
                    {entry.question}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4a4945]">{entry.answer}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section 5: Interactive Demo Invitation */}
        <section className="py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-[#141413] p-6 text-white sm:p-8 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:p-10">
              <div className="max-w-xl">
                <h2 className="font-display text-2xl leading-[1.15] font-extrabold tracking-[-0.03em] text-white sm:text-3xl">
                  Test the live Lagos demo store right now.
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#c9c6be] sm:text-base">
                  Add bottles to a bag on <span className="font-semibold text-white">Velour Scents Lagos</span>,
                  test Island vs. Pickup totals, then unlock the vendor admin portal to flip stock
                  and mark orders paid.
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row lg:mt-0 lg:shrink-0">
                <Link
                  id="footer-cta-demo-store"
                  to="/demo-scents"
                  className="focus-ring inline-flex min-h-12 items-center justify-center rounded-xl bg-[#10966b] px-5 text-sm font-bold whitespace-nowrap text-white transition-colors hover:bg-[#0d825c]"
                >
                  Try the Live Demo Store
                </Link>

                <Link
                  id="footer-cta-vendor-admin"
                  to="/demo-scents/admin/login"
                  className="focus-ring font-price inline-flex min-h-12 items-center justify-center rounded-xl border border-white/20 bg-white/10 px-4 text-[13.5px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-white/15 sm:px-5 sm:text-sm"
                >
                  {adminCtaLabel}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e6e4df] bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-[#63615c] sm:px-6 lg:px-8">
          <span className="font-medium text-[#2d2c29]">ShopEasy for Nigerian SMEs</span>
          <span>Lagos, Nigeria</span>
        </div>
      </footer>
    </div>
  );
}
