# ShopEasy Design System (`DESIGN.md`)

Mobile-first visual & interaction specification for **ShopEasy** (Slices 1–6), engineered primarily for **375×812px** mobile viewports (Instagram in-app browser, WhatsApp webviews, Chrome Android, and iOS Safari).

---

## 1. Core Aesthetic Direction
- **Quiet Frame, Vivid Merchandise:** Every vendor storefront (`/:slug`) uses a calm, warm-neutral canvas (`#fafaf9`) and pure white cards (`#ffffff`) with crisp `1px` hairlines—never SaaS gradients, tinted washes, or decorative noise—so product photography and each tenant's dynamic `vendor.accent_color` stand out cleanly.
- **Dynamic Tenant Branding with Contrast Safety:** Vendor brand accents apply strictly to high-signal moments: the `3px` top brand bar, store monogram fallback, active filter pills, in-bag badges, stepper increment actions, and primary CTAs. Foreground text on `vendor.accent_color` is always computed via WCAG relative luminance (`getContrastTextColor` → `#ffffff` or `#111827`), paired with a subtle `1px` inner edge (`ring-1 ring-black/8`) so light vendor accents remain crisp on white surfaces.
- **Thumb-Zone Ergonomics:** Every interactive control meets or exceeds **44×44px** (`min-h-11` / `h-11 w-11`), primary conversion CTAs stand **48–52px** tall (`min-h-12` / `min-h-13`), adjacent tap targets maintain at least **8px** (`gap-2`) separation, and fixed bottom bars always pair with `pb-24` + `env(safe-area-inset-bottom)` clearance.

---

## 2. Three-Layer Token Architecture (`client/src/index.css`)

Following the **Primitive → Semantic → Component** architecture:

### Layer 1 — Primitive Tokens
| Token | Value | Purpose |
|---|---|---|
| `--stone-50` | `#fafaf9` | Warm paper base |
| `--stone-100` | `#f5f5f4` | Subtle fill / image well |
| `--stone-200` | `#e7e5e4` | Hairline border |
| `--stone-300` | `#d6d3d1` | Emphasized border / sheet handle |
| `--stone-500` | `#78716c` | Muted metadata (≥ 4.6:1 on white) |
| `--stone-600` | `#57534e` | Secondary copy (≥ 7.1:1 on white) |
| `--stone-700` | `#44403c` | Control label / secondary button text |
| `--stone-900` | `#1c1917` | Primary neutral button / strong text |
| `--stone-950` | `#0c0a09` | Display headings & Naira prices |
| `--emerald-50` / `--emerald-600` / `--emerald-700` / `--emerald-900` | `#ecfdf5` / `#059669` / `#047857` / `#064e3b` | Live stock status & WhatsApp handoff |
| `--amber-50` / `--amber-200` / `--amber-950` | `#fffbeb` / `#fde68a` / `#451a03` | Cart reconciliation & session notices |
| `--rose-50` / `--rose-200` / `--rose-600` / `--rose-900` | `#fff1f2` / `#fecdd3` / `#e11d48` / `#881337` | Validation errors & destructive actions |

### Layer 2 — Semantic Surface, Text, Border & Elevation Tokens
| Semantic Token | Resolves To | Usage |
|---|---|---|
| `--surface-canvas` | `var(--stone-50)` | Page background across storefront & admin |
| `--surface-card` | `#ffffff` | Product cards, admin rows, summary panels |
| `--surface-subtle` | `var(--stone-100)` | Image placeholders, muted wells, inactive steppers |
| `--surface-muted` | `rgb(245 245 244 / 0.85)` | Out-of-stock card container & disabled inputs |
| `--surface-glass` | `rgb(255 255 255 / 0.95)` | Sticky headers, sticky cart bar, bottom nav |
| `--surface-scrim` | `rgb(12 10 9 / 0.48)` | Backdrop behind bottom sheets & drawers |
| `--text-primary` | `var(--stone-950)` | Store names, product titles, Naira totals |
| `--text-secondary` | `var(--stone-700)` | Supporting body copy & inactive pill labels |
| `--text-muted` | `var(--stone-500)` | Timestamps, stock counts, helper captions (never `< stone-500` for readable copy) |
| `--border-subtle` | `rgb(231 229 228 / 0.9)` | Card outlines, section dividers |
| `--border-strong` | `var(--stone-300)` | Hover borders, secondary action outlines |
| `--shadow-card` | `0 1px 2px rgb(12 10 9 / 0.04)` | Resting cards & inputs |
| `--shadow-elevated` | `0 4px 12px -2px rgb(12 10 9 / 0.06), 0 1px 3px rgb(12 10 9 / 0.04)` | Hover cards, login & order confirmation cards |
| `--shadow-bar` | `0 -6px 20px -4px rgb(12 10 9 / 0.08)` | Sticky cart bar & admin bottom navigation |
| `--shadow-sheet` | `0 -12px 36px -6px rgb(12 10 9 / 0.18)` | Quick-view sheet, checkout drawer, product form sheet |

### Layer 3 — Component Radii, Motion & Focus Tokens
| Token / Utility | Specification |
|---|---|
| `--radius-control` (`rounded-xl`) | `12px` — buttons, inputs, thumbnails, search bars, PIN slots |
| `--radius-card` (`rounded-2xl`) | `16px` — product cards, admin product rows, info panels |
| `--radius-sheet` (`rounded-t-3xl` / `rounded-3xl`) | `24px` — bottom sheets, drawers, focal auth/receipt cards |
| `--duration-fast` / `--duration-sheet` | `150ms ease-out` (colors/opacity) · `200ms cubic-bezier(0.16, 1, 0.3, 1)` (sheets) |
| `.focus-ring` | Keyboard-only `focus-visible` `2px` ring (`rgb(28 25 23 / 0.22)`) with `1px` offset |
| `.input-field` | `min-h-11` (`44px`), `16px` font on mobile (`sm:text-sm`) to prevent iOS Safari auto-zoom, crisp border + focus ring |

---

## 3. Typography & Naira Price Scale (375px Primary)
- **Display Font (`--font-display`):** *Plus Jakarta Sans* (`600`, `700`, `800`) — tight negative tracking (`-0.02em`) for store headers, product names, and modal titles.
- **UI & Body Font (`--font-sans`):** *Inter* (`400`, `500`, `600`, `700`) — high x-height legibility on compact mobile screens.
- **Price Numeric Discipline (`.font-price`):** `font-variant-numeric: tabular-nums` applied to **every** Naira amount (`₦45,000`), item count, PIN digit, and countdown timer so vertical columns and live quantity updates never jitter horizontally.

| Role | Size / Line-Height | Weight & Tracking | Usage |
|---|---|---|---|
| **Page / Modal Title** | `20px–24px` (`1.2`) | `800`, `-0.025em` | Storefront title, Order code, Admin login heading |
| **Section Heading** | `17px–18px` (`1.25`) | `800`, `-0.02em` | Sheet headers (`Review Your Order`, `Price Sheet`) |
| **Card Title** | `14px–14.5px` (`1.3`) | `700`, `-0.015em` | 2-line clamped product titles in 2-col 375px grid |
| **Card / Row Price** | `15px–18px` (`1.2`) | `800`, `tabular-nums` | Product card price, sticky bar subtotal, inline admin price |
| **Form Input** | `16px` mobile / `14px` `sm:` | `400–600` | Prevents iOS auto-zoom on focus while keeping desktop compact |
| **Body / Control** | `13px–14px` (`1.45`) | `500–700` | Buttons, filter pills, delivery zones, form values |
| **Section Overline / Meta** | `11px–12px` (`1.35`) | `600–700`, `+0.04em` | Category labels, stock summaries, field labels |

---

## 4. Bottom Sheet & Drawer Rhythm
All mobile overlays (`ProductQuickViewSheet`, `CheckoutDrawer`, `ProductFormSheet`) share a unified anatomy:
1. **Scrim:** Fixed `bg-stone-950/50 backdrop-blur-[2px]` with `150ms` fade-in (`prefers-reduced-motion` safe).
2. **Sheet Container:** Anchored bottom on `< 640px` (`rounded-t-3xl`, `max-h-[90dvh]`–`92dvh`), centered dialog on `sm:` (`sm:rounded-3xl`), shadow `--shadow-sheet`.
3. **Drag Handle:** Centered `36×4px` (`h-1 w-9 rounded-full bg-stone-300/90`) in a dedicated `pt-2.5 pb-1` slot on mobile (`sm:hidden`).
4. **Header Bar:** `px-5 py-3.5 border-b border-stone-200/85` with title, contextual subtitle, and a `44×44px` (`h-11 w-11`) circular close button (`border border-stone-200/80 bg-stone-100/90`).
5. **Scrollable Body + Safe-Area Sticky Footer:** Body scrolls independently (`overflow-y-auto overscroll-contain`) while primary conversion actions sit in a pinned footer (`px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]`).

---

## 5. Semantic Badge & Status States
All badges enforce single-line integrity (` whitespace-nowrap`), non-color indicators (dot, icon, or explicit label), and ≥ 4.5:1 text contrast:

| State | Visual Treatment | Where Used |
|---|---|---|
| **In Stock** | `bg-emerald-50 text-emerald-900 border-emerald-600/25` + `6px` `bg-emerald-600` dot | Filter toggle, Quick-view badge, Admin product row |
| **Out of Stock** | Overlay: `bg-stone-950/82 text-white backdrop-blur-xs`; Inline: `bg-stone-100 text-stone-700 border-stone-200` + `bg-stone-400` dot; Photo: `opacity-65 grayscale-[45%]` | Product card overlay, Quick-view, Admin row |
| **In Bag (`N in bag`)** | `vendor.accent_color` bg + `getContrastTextColor` fg + `ring-1 ring-white/25 shadow-sm`, `.font-price` | Top-right of active `ProductCard` image |
| **Order Logged** | `bg-emerald-50 text-emerald-800 border-emerald-200/80` + check badge | `OrderSentPage` header |
| **Order Pending** | `bg-amber-50 text-amber-950 border-amber-300/80` + `6px` `bg-amber-500` dot | `AdminOrderCard` status badge, Pending stats card |
| **Order Paid** | `bg-sky-50 text-sky-950 border-sky-300/80` + `6px` `bg-sky-600` dot | `AdminOrderCard` status badge |
| **Order Delivered** | `bg-emerald-50 text-emerald-950 border-emerald-600/25` + `6px` `bg-emerald-600` dot | `AdminOrderCard` status badge & completion bar |
| **Order Cancelled** | `bg-stone-100 text-stone-600 border-stone-200` + `6px` `bg-stone-400` dot | `AdminOrderCard` status badge |
| **Warning / Reconciliation** | `bg-amber-50 text-amber-950 border-amber-200` | Removed out-of-stock cart notice, session expiry notice |
| **Error / Destructive** | `bg-rose-50 text-rose-900 border-rose-200` | Form validation alerts, PIN error, delete confirmation |
