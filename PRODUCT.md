# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary — Nigerian Instagram & WhatsApp SME vendors** (perfumes, skincare, fashion, cakes, accessories) running their business almost exclusively on phones. Their job is to keep Naira prices and stock up to date in seconds, stop answering repetitive "DM for price" messages, log incoming WhatsApp orders, confirm bank transfers, hand off drop-off details to dispatch riders, and track daily paid revenue.
- **Secondary — Mobile buyers** clicking a vendor's bio or WhatsApp status link (frequently inside Instagram or WhatsApp in-app browsers on 3G/4G Nigerian mobile data). Their job is to check live Naira prices and stock without creating an account, build an order with their delivery zone or pickup option, and send a clean, totaled order straight to the vendor's WhatsApp.

## Product Purpose

ShopEasy is a multi-tenant **WhatsApp Order-to-Invoice & Live Price-Sheet Portal** for Nigerian SMEs. It eliminates "DM for price" drop-off by turning a vendor's catalog and delivery zones into a fast public storefront (`/:slug`) that validates prices and stock server-side, logs every order to PostgreSQL (Supabase) as `pending`, and hands off an itemized `wa.me` order summary to the vendor's WhatsApp. Success means buyers complete orders without back-and-forth DMs and vendors manage live prices, stock, orders, and daily WAT revenue from their phone.

## Positioning

Unlike card-checkout e-commerce platforms that charge payment gateway fees and hold funds for settlement, ShopEasy fits directly into how Nigerian social commerce already works: **zero payment gateway fees**, **direct bank transfer** straight to the vendor's own bank account (GTBank, Moniepoint, OPay, Zenith, etc.), **no buyer login**, **6-digit PIN mobile vendor admin**, and **server-verified WhatsApp order handoff** engineered for Instagram/WhatsApp in-app browsers.

## Operating Context

- **Primary device & network:** 375px mobile smartphones on Nigerian 3G/4G mobile data.
- **Browser environment:** Instagram in-app browser, WhatsApp webviews, Chrome Android, and iOS Safari — where `window.open()` after async calls is unreliable and must always pair with a visible fallback `<a href={whatsappUrl}>` and copy-to-clipboard action on `/:slug/order-sent`.
- **Daily vendor rituals:** Inline Naira price updates when market costs change, 1-tap stock toggles when items sell out, 1-tap **Copy Rider Details** for Lagos/interstate bike dispatch, 1-tap `Pending → Paid → Delivered` status progression, and Africa/Lagos (WAT) daily revenue tracking.

## Capabilities and Constraints

- **Multi-tenant slug architecture:** One codebase serves all vendors via `/:slug`, `/:slug/order-sent`, `/:slug/admin/login`, `/:slug/admin/orders`, `/:slug/admin/products`, and `/:slug/admin/settings` (plus `/` landing page).
- **Server-side truth & tenant isolation:** All request bodies validated with Zod; order totals and stock availability recalculated against Supabase on `POST /api/stores/:slug/orders`; `/admin` routes enforce strict tenant isolation (`vendorId` in `httpOnly` JWT cookie matches `:slug`); `admin_pin_hash` is never returned.
- **Currency & media rules:** All prices stored as whole integers (`price_ngn`) and formatted via shared `formatNaira(amount)` (`₦45,000`, `tabular-nums`); product photos compressed client-side to `≤ 800px` before upload to Supabase Storage (`product-images`).
- **Confirmed v1 out-of-scope:** No buyer accounts/login, no Paystack or card checkout, no multi-branch inventory, no analytics charts, and no dark mode.
- **Undecided / not yet established:** Public SaaS pricing tiers and formal onboarding SLA terms outside the demo.

## Brand Commitments

- **Name:** ShopEasy.
- **Tenant neutrality on storefronts:** Each vendor's `/:slug` storefront preserves the vendor's own store name, optional logo, and dynamic `vendor.accent_color` (paired with accessible contrast text) so merchandise and vendor identity lead rather than ShopEasy platform chrome.
- **Source of truth:** `SPEC.md` defines v1 scope and vertical slices (Slices 0–8); `AGENTS.md` defines engineering guardrails.

## Evidence on Hand

- **Live seeded demo store:** `/demo-scents` (*Velour Scents Lagos*, admin portal at `/demo-scents/admin/login` with demo PIN `123456`).
- **Absences (do not fabricate):** No real vendor testimonials, live customer case studies, press mentions, or confirmed public pricing plans are on hand yet.

## Product Principles

1. **Zero-friction buyer checkout:** No login, no gateway detours, and Instagram/WhatsApp in-app browser safety on every order handoff.
2. **Phone-first speed for vendors:** Every recurring vendor action (price edit, stock toggle, mark paid, copy rider details) completes in one or two taps on a 375px screen.
3. **Server-verified honesty:** Buyers never check out stale prices or sold-out items; every order is logged with an order code before WhatsApp opens.
4. **Direct vendor economics:** Zero gateway commission — money goes straight to the vendor's bank account with clear transfer details.

## Accessibility & Inclusion

- **Mobile ergonomics:** All interactive buttons and tap targets must be at least 44px tall (`>= 44px`), with zero horizontal scroll at 375px viewport width and bottom-bar clearance (`pb-24`) above fixed bars.
- **Contrast & clarity:** Dynamic vendor accent colors must always compute accessible foreground contrast (`getContrastTextColor`), and status indicators must not rely on color alone.
