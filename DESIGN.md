---
name: ShopEasy
description: Mobile-first live Naira price sheets and WhatsApp order-to-invoice storefronts for Nigerian SMEs.
colors:
  default-charcoal: "#111827"
  receipt-pine: "#0b6e4f"
  whatsapp-emerald: "#047857"
  live-emerald: "#059669"
  mint-wash: "#ecf7f2"
  emerald-wash: "#ecfdf5"
  warm-paper: "#fafaf9"
  editorial-parchment: "#fafaf8"
  pure-card: "#ffffff"
  stone-well: "#f5f5f4"
  sand-tray: "#f2f0eb"
  hairline-stone: "#e7e5e4"
  strong-stone: "#d6d3d1"
  muted-slate: "#78716c"
  secondary-charcoal: "#57534e"
  control-ink: "#44403c"
  ledger-ink: "#1c1917"
  espresso-ink: "#141413"
  carbon-ink: "#0c0a09"
  pending-amber: "#d97706"
  amber-wash: "#fffbeb"
  amber-border: "#fde68a"
  amber-ink: "#451a03"
  paid-sky: "#0284c7"
  sky-wash: "#f0f9ff"
  alert-rose: "#e11d48"
  rose-wash: "#fff1f2"
  rose-border: "#fecdd3"
  rose-ink: "#881337"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, Inter, system-ui, sans-serif"
    fontSize: "2.1rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Plus Jakarta Sans, Inter, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Plus Jakarta Sans, Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  card-title:
    fontFamily: "Plus Jakarta Sans, Inter, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  price:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.02em"
    fontFeature: '"tnum" 1'
  body:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  input:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
  label:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0.02em"
rounded:
  control: "12px"
  card: "16px"
  sheet: "24px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.default-charcoal}"
    textColor: "{colors.pure-card}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0px 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.ledger-ink}"
  button-secondary:
    backgroundColor: "{colors.pure-card}"
    textColor: "{colors.control-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "0px 14px"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.stone-well}"
  button-whatsapp:
    backgroundColor: "{colors.whatsapp-emerald}"
    textColor: "{colors.pure-card}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0px 20px"
    height: "52px"
  button-whatsapp-hover:
    backgroundColor: "{colors.receipt-pine}"
  input-field:
    backgroundColor: "{colors.pure-card}"
    textColor: "{colors.ledger-ink}"
    typography: "{typography.input}"
    rounded: "{rounded.control}"
    padding: "0px 14px"
    height: "44px"
  card-surface:
    backgroundColor: "{colors.pure-card}"
    textColor: "{colors.carbon-ink}"
    rounded: "{rounded.card}"
    padding: "14px"
  badge-in-stock:
    backgroundColor: "{colors.emerald-wash}"
    textColor: "{colors.receipt-pine}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  badge-pending:
    backgroundColor: "{colors.amber-wash}"
    textColor: "{colors.amber-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  badge-paid:
    backgroundColor: "{colors.sky-wash}"
    textColor: "{colors.paid-sky}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  sheet-panel:
    backgroundColor: "{colors.pure-card}"
    textColor: "{colors.carbon-ink}"
    rounded: "{rounded.sheet}"
    padding: "20px"
---

# Design System: ShopEasy

## Overview

**Creative North Star: "The Live Price Ledger"**

ShopEasy treats mobile social commerce like a freshly printed boutique price sheet paired with a crisp transfer receipt. On vendor storefronts (`/:slug`) and the mobile admin portal (`/:slug/admin`), neutral warm-paper surfaces and pure white cards step back behind clean `1px` hairlines so product photography, tabular Naira totals, and each merchant's dynamic brand accent lead the eye without competing noise.

On the ShopEasy landing page (`/`), the same ledger grammar expands into an editorial, high-contrast layout anchored by warm parchment, espresso ink, and deep receipt pine—demonstrating real Nigerian commerce artifacts (live Naira price lists and itemized WhatsApp order slips) instead of generic SaaS illustrations, gradient washes, or decorative marketing cards.

We explicitly reject noisy background gradients, multi-accent palettes that clash with tenant branding, hover-only interactions that break on touch devices, and low-contrast muted gray copy that disappears in bright daylight on budget smartphones.

**Key Characteristics:**
- Warm neutral canvas paired with pure white cards and `1px` hairline boundaries so merchandise and dynamic tenant accents stay unmistakable.
- Tabular-numeral Naira discipline across every price tag, subtotal, delivery fee, PIN slot, and daily revenue figure.
- One-thumb mobile ergonomics at 375px primary width (`>= 44px` tap targets, `>= 8px` touch separation, safe-area sticky docks, and `96px` bottom clearance).
- Honest semantic state indicators combining color, border, status dot or icon, and explicit label text across stock and order workflows.

## Colors

A quiet, high-contrast warm-stone neutral spine paired with one dynamic per-tenant accent slot on storefronts and authoritative receipt green for live stock and WhatsApp handoff.

### Primary
- **Default Charcoal** (`#111827`): Fallback tenant accent (`DEFAULT_ACCENT_COLOR` in `client/src/lib/theme.ts`) and baseline primary CTA fill whenever a vendor has not configured a custom hex accent. Runtime storefront accents override this role via `vendor.accent_color` (with curated presets in `settingsValidation.ts`: Charcoal `#111827`, Forest `#065f46`, Terracotta `#9a3412`, Royal Navy `#1e3a8a`, Burgundy `#881337`, Espresso `#44403c`, Deep Teal `#115e59`, Ochre `#a16207`).
- **Receipt Pine** (`#0b6e4f`): Authoritative landing-page primary conversion fill and live WhatsApp slip accent, evoking Nigerian commerce trust without neon glare.
- **WhatsApp Emerald** (`#047857`): Primary conversion fill on the `Open WhatsApp Now` handoff button on `/:slug/order-sent`.

### Secondary
- **Live Emerald** (`#059669`) and **Emerald Wash** (`#ecfdf5`) / **Mint Wash** (`#ecf7f2`): Active stock switches, `In Stock` pills, `Delivered` order badges, `Free` pickup indicators, and the incoming WhatsApp order slip background.
- **Pending Amber** (`#d97706`), **Amber Wash** (`#fffbeb`), **Amber Border** (`#fde68a`), and **Amber Ink** (`#451a03`): Open `Pending` order status pills, interactive pending filter card, cart reconciliation notices, and session expiry banners.
- **Paid Sky** (`#0284c7`) and **Sky Wash** (`#f0f9ff`): `Paid` order status pills separating confirmed bank transfers from `Pending` and `Delivered` states.
- **Alert Rose** (`#e11d48`), **Rose Wash** (`#fff1f2`), **Rose Border** (`#fecdd3`), and **Rose Ink** (`#881337`): Inline validation errors, PIN login failures, and two-step destructive confirmations (`Confirm Delete`, `Confirm Cancel`).

### Neutral
- **Warm Paper** (`#fafaf9`) and **Editorial Parchment** (`#fafaf8`): Primary page canvas for app routes (`--surface-canvas`) and the landing page.
- **Pure Card** (`#ffffff`): Elevated cards, product tiles, order rows, form inputs, and bottom sheets (`--surface-card`).
- **Stone Well** (`#f5f5f4`) and **Sand Tray** (`#f2f0eb`): Image placeholders, inactive quantity steppers, recessed interactive preview frames, and out-of-stock muted card containers (`rgb(245 245 244 / 0.85)`).
- **Hairline Stone** (`#e7e5e4`) and **Strong Stone** (`#d6d3d1`): Resting `1px` structural borders (`rgb(231 229 228 / 0.92)`), hover borders, and mobile sheet drag handles.
- **Muted Slate** (`#78716c`): Minimum-contrast metadata, timestamps, helper hints, and section overlines (at least `4.6:1` against white—never lighter for readable text).
- **Secondary Charcoal** (`#57534e`) and **Control Ink** (`#44403c`): Supporting copy, inactive filter pills, and secondary button labels.
- **Ledger Ink** (`#1c1917`), **Espresso Ink** (`#141413`), and **Carbon Ink** (`#0c0a09`): Primary neutral buttons, headings, product titles, and Naira figures.

### Named Rules
**The Quiet Frame Rule.** Storefronts (`/:slug`) and admin screens must stay neutral warm stone and white so product photography and `vendor.accent_color` carry all brand color—never apply decorative gradients or competing platform brand hues to vendor surfaces.

**The Dynamic Contrast Rule.** Every surface filled with `vendor.accent_color` must compute its text color via `getContrastTextColor(hex)` (switching between `#ffffff` and `#111827` at relative luminance `0.36`) and include a subtle inner edge (`1px inset rgb(0 0 0 / 0.08)`) so light vendor accents remain crisp on white cards.

**The No-Bare-Color Rule.** Status badges, stock indicators, and validation states never communicate meaning with hue alone; every badge pairs a distinct label with a `6px` dot or inline SVG icon and keeps readable copy at or darker than Muted Slate (`#78716c`).

## Typography

**Display Font:** Plus Jakarta Sans (`600`, `700`, `800`, fallback `Inter, system-ui, sans-serif`) — geometric precision with tight negative tracking that gives store names, order codes, and headlines editorial authority on small screens.
**Body & Numeric Font:** Inter (`400`, `500`, `600`, `700`, fallback `system-ui, -apple-system, sans-serif`) — high x-height legibility for dense product grids, delivery addresses, and form inputs, paired with `tabular-nums` (`.font-price`) for every financial or counted figure.

### Hierarchy
- **Display** (`800`, `33.6px` mobile / `52px` desktop, `1.08` line-height, `-0.035em` tracking): Landing page hero headline only.
- **Headline** (`800`, `24px`, `1.2` line-height, `-0.025em` tracking): Order codes on `OrderSentPage`, admin login store titles, quick-view prices, and Today's Paid Revenue figure.
- **Title** (`800`, `17px–20px`, `1.25` line-height, `-0.02em` tracking): Storefront header title, sheet headers (`Review Your Order`, `Add New Product`), and admin page headings (`Orders`, `Price Sheet`, `Store Settings`).
- **Card Title** (`700`, `14px–14.5px`, `1.3` line-height, `-0.015em` tracking): Two-line clamped product titles in the 2-column storefront grid and admin product/order rows.
- **Price** (`800`, `15px–24px`, `1.2` line-height, `-0.02em` tracking, `font-variant-numeric: tabular-nums`): Every Naira figure formatted through shared `formatNaira(amount)` (`₦45,000`), item quantities, PIN slots, and countdown timers.
- **Body** (`400–600`, `14px`, `1.5` line-height): Store descriptions, delivery zone rows, Q&A copy, and primary button labels (`< 68ch` measure on desktop).
- **Input** (`400–600`, `16px` on mobile scaling to `14px` at `640px+`): Prevents iOS Safari auto-zoom on focus while keeping desktop forms compact.
- **Label & Overline** (`600–700`, `11px–12px`, `1.35` line-height, `+0.02em` to `+0.04em` tracking): Form field labels, category captions, status pills, and section overlines (`Items`, `Delivery Zones`, `Bank Transfer Details`).

### Named Rules
**The Tabular Naira Rule.** Every Naira amount, quantity count, and PIN slot must carry `.font-price` (`font-variant-numeric: tabular-nums`) and whole-integer formatting via `formatNaira` so live cart increments and vertically stacked receipt columns never jitter.

## Layout

Designed mobile-first for **375×812px** phones (zero horizontal overflow: `overflow-x: clip` on `html` and `body`), expanding cleanly without layout gimmicks across `640px` (`sm`) and `1024px–1280px` (`lg` desktop).

- **App Container Width:** Centered single column capped at `672px` (`max-w-2xl`) with `16px` horizontal padding (`px-4`) across storefronts and admin pages; focal auth/confirmation cards cap at `448px–512px` (`max-w-md` / `max-w-lg`).
- **Landing Container Width:** Centered `1152px` (`max-w-6xl`) with `16px` mobile / `24px` tablet / `32px` desktop gutters and a 12-column asymmetric split hero at `1024px+`.
- **Product Grid:** 2 columns with `12px` gaps on mobile (`375px` yields `165.5px` card width), expanding to 3 columns with `16px` gaps at `640px+`.
- **Spacing Rhythm:** Strict `4px` base grid (`4 / 8 / 12 / 16 / 20 / 24px`). Adjacent interactive touch targets always keep at least `8px` (`gap-2`) separation.
- **Sticky Chrome & Safe Clearance:** Top filter/admin bars stick at `top: 0` (`z-20`) with translucent white blur (`rgb(255 255 255 / 0.95)`). Fixed bottom chrome (`StickyCartBar` and `AdminLayout` 3-tab navigation, `z-30`) honors `env(safe-area-inset-bottom)` and requires `96px` (`pb-24`) bottom clearance on underlying content/footers; floating toasts sit at `bottom: 80px` (`z-40`) above the nav dock.

### Named Rules
**The Thumb-Zone Clearance Rule.** Every interactive control must measure at least `44×44px` (`48px–52px` for primary conversion CTAs) with `>= 8px` between adjacent targets, and every page with a fixed bottom bar must reserve `96px` (`pb-24`) clearance so the final item is never occluded.

## Elevation & Depth

ShopEasy uses **subtle structural layering**: `1px` warm-stone borders establish crisp edges on bright phone screens, while whisper-light directional shadows differentiate resting cards, sticky bottom docks, and modal bottom sheets.

**Shadow Vocabulary:**
- **Card Resting (`--shadow-card`):** `0 1px 2px rgb(12 10 9 / 0.04)` — resting product cards, admin rows, stat tiles, and refresh controls.
- **Card Elevated (`--shadow-elevated`):** `0 4px 12px -2px rgb(12 10 9 / 0.06), 0 1px 3px rgb(12 10 9 / 0.04)` — hovered product cards, PIN login card, and order confirmation receipt card.
- **Fixed Bottom Dock (`--shadow-bar`):** `0 -6px 20px -4px rgb(12 10 9 / 0.08)` — upward cast separating `StickyCartBar` and `AdminLayout` bottom navigation from scrolled lists.
- **Overlay Sheet (`--shadow-sheet`):** `0 -12px 36px -6px rgb(12 10 9 / 0.18)` — modal elevation for `ProductQuickViewSheet`, `CheckoutDrawer`, and `ProductFormSheet` over a `rgb(12 10 9 / 0.48)` backdrop scrim with `2px` blur.
- **Keyboard Focus Ring (`.focus-ring`):** `0 0 0 1px #ffffff, 0 0 0 3px rgb(28 25 23 / 0.2)` — shown strictly on `:focus-visible` (inputs show `0 0 0 3px rgb(28 25 23 / 0.09)` or `rgb(225 29 72 / 0.14)` on error).

### Named Rules
**The Structural Hairline Rule.** Every card, input, and photo container must hold its boundary with a `1px` border (including a `1px` bottom hairline under product photos so white-background studio shots never bleed into white card bodies) rather than relying on heavy drop shadows.

## Shapes

A clear four-tier corner radius hierarchy maps directly to spatial scale so controls nest cleanly inside cards and cards nest cleanly inside sheets:

- **Controls (`12px` / `--radius-control`):** Buttons, form inputs, search bars, thumbnails, quantity steppers, delivery-zone radio cards, and 6-digit PIN slots.
- **Cards (`16px` / `--radius-card`):** Product cards, admin product rows, admin order cards, stat tiles, delivery-zone panels, and toast banners.
- **Sheets & Focal Panels (`24px` / `--radius-sheet`):** Top corners of mobile bottom sheets (`24px` all corners at `640px+`), plus focal standalone cards (`AdminLoginPage`, `OrderSentPage`, `AdminSettingsPage` sections, closing landing CTA).
- **Pills & Toggles (`9999px`):** Category filter tabs, status badges, circular `44×44px` sheet close buttons, 1-tap stock switches (`48×28px` track with `20px` white thumb), and mobile sheet drag handles (`36×4px`).
- **Top Brand Accent Rule:** Full-bleed `3px` strip across the top edge of `StorefrontHeader`, `OrderSentPage`, `AdminLoginPage`, and `AdminLayout` carrying `vendor.accent_color`.

## Components

### Buttons
Purposeful single-action controls with pointer cursors on all enabled buttons, subtle press compression (`scale(0.985–0.99)`), and keyboard-only focus rings.
- **Primary Vendor CTA (`button-primary`):** `48px` tall (`44px` in compact admin toolbars), `12px` radius, `0 20px` padding, filled with `vendor.accent_color` (fallback `#111827`) and `getContrastTextColor` text plus `1px inset rgb(0 0 0 / 0.08)` ring. Hover reduces opacity to `95%`; disabled drops to `50%–60%` with `not-allowed` cursor; loading replaces leading icon with a `16px` inline spinner.
- **Secondary Neutral (`button-secondary`):** `44px` tall, `12px` radius, `#ffffff` or `#f5f5f4` fill with `1px` Hairline Stone border and Control Ink text. Hover deepens border to Strong Stone and fills with Stone Well. Destructive secondary variants (`Log out`, `Delete`, `Cancel`) shift to Rose Wash / Rose Border / Rose Ink on hover.
- **WhatsApp Handoff (`button-whatsapp`):** `52px` tall on `OrderSentPage` (`#047857` fill, white bold text, `20px` chat SVG icon, hovers to `#0b6e4f`); soft secondary emerald variant (`#ecfdf5` fill, `#064e3b` text) in `AdminOrderCard` so the primary status progression CTA retains top hierarchy.

### Chips & Semantic Badges
Single-line (`whitespace-nowrap`) status pills and scrollable filter tabs that never wrap onto two lines.
- **Category & Status Filter Pills:** `44px` tall pill shape (`9999px` radius), `0 16px` horizontal padding; active pill takes `vendor.accent_color` + contrast text + subtle inset ring, inactive pill uses white fill with `1px` Hairline Stone border.
- **Status Badges (`In Stock`, `Out of Stock`, `Pending`, `Paid`, `Delivered`, `Cancelled`):** Compact pill (`2px–4px` vertical, `8px–10px` horizontal padding) combining a `6px` status dot, `1px` semantic border, light wash fill, and `>= 4.5:1` foreground text. Active `N in bag` overlays on `ProductCard` use `vendor.accent_color` + contrast text + tabular numerals.

### Cards
Clean white rectangular modules (`16px` radius, `1px` Hairline Stone border, `--shadow-card`) framing merchandise and operational workflows.
- **Product Card (`ProductCard`):** Square `1:1` photo well with `1px` bottom hairline, overlay stock/bag pill, `12px` body padding (category label, 2-line title, tabular Naira price), and a `44px` full-width `Add` button or active `QuantityStepper`. Out-of-stock cards soften to muted stone fill with `65%` opacity / `45%` grayscale imagery and disabled button.
- **Admin Order Card (`AdminOrderCard`):** Expandable summary button (`aria-expanded` + `aria-controls`) showing order code, semantic status badge, WAT timestamp, buyer name/phone/zone, tabular total, and compact item preview; followed by a two-row action footer pairing 1-tap `Copy Rider Details` + `WhatsApp Buyer` (`grid-cols-2`, `gap-2`) above 1-tap status progression (`Mark Paid` → `Mark Delivered`) and a two-step safe `Cancel` confirmation (`Keep` / `Confirm Cancel`).
- **Admin Product Row (`AdminProductRow`):** Two-tier card pairing a `56×56px` thumbnail, category/title/stock badge, and 1-tap `role="switch"` toggle on top with a 1-tap inline Naira price editor (`₦` input + `Save` + `Cancel`) and `Edit`/`Delete` actions below.
- **Today's Revenue Strip (`OrdersStatsStrip`):** Full-width hero card displaying `Today's Paid Revenue` in `24px` tabular Naira with a `WAT · Today` badge (preventing truncation at 375px), paired with a 2-column row for `Orders Today` and an interactive `Pending` filter tile.

### Inputs & Forms
Consistent `44px` single-line fields (`.input-field`, `12px` radius, `16px` mobile text) with visible labels above every control.
- **States:** Resting `1px #e7e5e4` border with faint `1px` inset shadow; hover shifts border to `#d6d3d1`; focus applies `#292524` border + `3px` soft charcoal ring; invalid (`aria-invalid="true"`) shifts border to `#e11d48` with soft rose ring and inline `role="alert"` message directly below.
- **6-Digit PIN Grid (`AdminLoginPage`):** Six equal `56px`-tall rounded-xl slots backed by a single numeric `one-time-code` input, showing filled dots (or digits when `Show PIN` is toggled), active cursor pulse, and rose error border on invalid PIN.

### Navigation & Sticky Docks
- **Storefront & Admin Top Header:** `3px` vendor accent bar, `36px–44px` logo or initials monogram (`1px` inset edge), truncated store name, live status/role subtitle, and `44px` right-aligned utility links (`Admin`, `Store`, `Log out`) separated by `8px`.
- **Sticky Cart Bar (`StickyCartBar`):** Fixed bottom dock showing live item count and tabular Naira subtotal beside a `48px` `Review Order` vendor-accent CTA.
- **Admin Bottom Navigation (`AdminLayout`):** Fixed 3-column bar (`Orders`, `Products`, `Settings`, `56px` min-height + safe area), `2.5px` top active indicator bar in `vendor.accent_color`, and `20px` outline SVG icons.

### Bottom Sheets & Drawers
Shared overlay anatomy across `ProductQuickViewSheet`, `CheckoutDrawer`, and `ProductFormSheet`: fixed `rgb(12 10 9 / 0.48)` backdrop blur scrim, `24px` top-rounded sheet (`max-h-[90dvh–92dvh]`, centered dialog at `640px+`), mobile `36×4px` drag handle, `44×44px` bordered circular close button, independently scrolling body (`overscroll-contain`), and sticky safe-area footer CTA. Entrance runs `200ms cubic-bezier(0.16, 1, 0.3, 1)` (`sheet-up`) and collapses immediately under `prefers-reduced-motion: reduce`.

### Signature Components
- **Quantity Stepper (`QuantityStepper`):** `44px`-tall pill-bordered control with a `44×44px` trash/minus button (`border-r`), atomic live-announced tabular count (`aria-atomic="true"` with `sr-only` `"in order"` context), and a `44×44px` vendor-accent `+` button.
- **1-Tap Stock Switch (`role="switch"`):** `48×28px` rounded-full track (`#059669` on, `#d6d3d1` off) with `20px` white thumb, wrapped in a `44px`-tall touch wrapper carrying a visible keyboard `focus-visible` ring on the track.

## Do's and Don'ts

### Do:
- **Do** keep every vendor storefront (`/:slug`) on Warm Paper (`#fafaf9`) and Pure Card (`#ffffff`) surfaces so product photography and `vendor.accent_color` stay focal.
- **Do** compute foreground text on every dynamic `vendor.accent_color` surface with `getContrastTextColor` and add a `1px inset rgb(0 0 0 / 0.08)` border safeguard for light accents.
- **Do** apply `.font-price` (`tabular-nums`) and `formatNaira` to every Naira price, delivery fee, order subtotal, and daily revenue figure.
- **Do** keep all interactive buttons, switches, tabs, and toast dismiss controls at `>= 44px` height with `>= 8px` (`gap-2`) spacing and `pb-24` clearance above fixed bottom bars.
- **Do** keep mobile form inputs at `16px` font size (`text-base sm:text-sm`) to prevent iOS Safari focus zoom, and apply `.focus-ring` / `:focus-visible` rings to every interactive element.
- **Do** pair `prefers-reduced-motion: reduce` fallbacks with every sheet and transition animation (`150ms`–`200ms`).

### Don't:
- **Don't** add SaaS gradient washes, dark-mode toggles, analytics charts, or competing platform brand colors to vendor storefronts or admin screens (out of scope for v1 and breaks tenant neutrality).
- **Don't** use text lighter than Muted Slate (`#78716c`, `stone-500`) for readable labels, captions, or metadata on light surfaces.
- **Don't** remove keyboard focus outlines (`focus:outline-none`) without providing a matching `focus-visible` ring.
- **Don't** let compact pill badges or action-bar buttons wrap awkwardly across two lines at 375px width, or place long Naira revenue totals inside cramped 3-column mobile cells.
- **Don't** rely solely on `window.open()` for WhatsApp checkout handoff—always pair auto-redirect with the visible `52px` `Open WhatsApp Now` link and `Copy Order Summary` button on `/:slug/order-sent`.
