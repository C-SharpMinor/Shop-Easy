# WhatsApp Order-to-Invoice & Live Price-Sheet Portal — Product & Technical Spec

## 1. Overview
A multi-tenant, mobile-first web application for Nigerian Instagram/WhatsApp vendors.
- **Buyers** visit `/:slug` (no login required), browse live Naira prices and stock status, build a cart, select a delivery zone, and tap **"Send Order on WhatsApp"**.
- **The System** validates prices/stock server-side, logs the order to the database as `pending`, and hands off a pre-formatted, itemized order summary to the vendor's WhatsApp (`wa.me`).
- **Vendors** log into `/:slug/admin` with a 6-digit PIN to update prices inline, toggle items out of stock in one tap, view today's logged orders, mark orders `paid`/`delivered`, and message buyers back on WhatsApp.

## 2. Tech Stack
- **Frontend (`client/`):** React, Vite, TypeScript, React Router, Tailwind CSS
- **Backend (`server/`):** Node.js, Express, TypeScript (entry point: `server/src/server.ts`), `zod` for request validation, `bcryptjs` + `jsonwebtoken` (httpOnly cookies) for PIN auth
- **Database & Storage:** Supabase (PostgreSQL + Supabase Storage for product images)
- **Deployment:** Frontend on Vercel / Cloudflare Pages; Backend on Render / Railway / Fly.io

## 3. Multi-Tenant Architecture
One codebase serves all vendors via URL slug:
- `/:slug` — Public mobile storefront
- `/:slug/order-sent` — Confirmation & fallback WhatsApp/copy screen
- `/:slug/admin/login` — Vendor 6-digit PIN login
- `/:slug/admin/orders` — Order log & today's revenue summary
- `/:slug/admin/products` — Live price sheet & stock manager
- `/:slug/admin/settings` — Store details, WhatsApp number, delivery zones, bank details

## 4. Database Schema (PostgreSQL / Supabase)

### `vendors`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` (PK) | Default `gen_random_uuid()` |
| `slug` | `text` (UNIQUE) | URL identifier, e.g. `coles-bakeshop` |
| `name` | `text` | Display store name |
| `whatsapp_number` | `text` | International format without `+`, e.g. `2348101700833` |
| `accent_color` | `text` | Hex color for store branding, default `#111827` |
| `logo_url` | `text` (nullable) | Optional store logo |
| `delivery_zones` | `jsonb` | Array of `{ "label": string, "fee": number }` |
| `bank_details` | `text` | Plain text bank name, account number, account name |
| `order_notes_placeholder` | `text` | Niche-specific prompt (e.g., "Cake inscription / delivery time") |
| `admin_pin_hash` | `text` | `bcrypt` hash of 6-digit admin PIN |
| `created_at` | `timestamptz` | Default `now()` |

### `products`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` (PK) | Default `gen_random_uuid()` |
| `vendor_id` | `uuid` (FK -> `vendors.id`) | Indexed |
| `name` | `text` | Product title |
| `category` | `text` | Filter pill label |
| `price_ngn` | `integer` | Whole Naira amount (never float) |
| `image_url` | `text` (nullable) | Compressed square image URL |
| `in_stock` | `boolean` | Default `true` |
| `sort_order` | `integer` | Default `0` |
| `created_at` | `timestamptz` | Default `now()` |

### `orders`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` (PK) | Default `gen_random_uuid()` |
| `order_code` | `text` (UNIQUE) | Short readable code, e.g. `ORD-1042` |
| `vendor_id` | `uuid` (FK -> `vendors.id`) | Indexed |
| `customer_name` | `text` | Required |
| `customer_phone` | `text` | Required |
| `delivery_zone` | `text` | Selected zone label |
| `delivery_address` | `text` | Required unless Pickup |
| `order_notes` | `text` (nullable) | Optional buyer note |
| `delivery_fee` | `integer` | Snapshot of fee in NGN |
| `subtotal` | `integer` | Server-calculated sum of items |
| `total` | `integer` | `subtotal + delivery_fee` |
| `items` | `jsonb` | Snapshot: `[{ productId, name, qty, unitPrice }]` |
| `status` | `text` | `pending` \| `paid` \| `delivered` \| `cancelled` |
| `created_at` | `timestamptz` | Default `now()` |

## 5. API Endpoints (`server/src/server.ts`)

### Public Endpoints
- `GET /api/stores/:slug` — Returns public vendor profile (excludes `admin_pin_hash`) + products list.
- `POST /api/stores/:slug/orders` — Validates cart items against DB (recalculates prices server-side, rejects out-of-stock items), inserts `orders` row, returns `{ orderCode, total, whatsappUrl, formattedSummary }`.

### Admin Auth
- `POST /api/stores/:slug/admin/login` — Verifies 6-digit PIN, sets `httpOnly`, `SameSite=Lax` signed JWT cookie scoped to `vendor_id`.
- `POST /api/stores/:slug/admin/logout` — Clears session cookie.

### Protected Admin Endpoints (Require valid cookie matching `:slug`'s `vendor_id`)
- `GET /api/stores/:slug/admin/orders?status=all` — Lists orders newest-first + today's summary stats (`ordersToday`, `pendingCount`, `paidRevenueToday`).
- `PATCH /api/stores/:slug/admin/orders/:orderId` — Updates order `status`.
- `POST /api/stores/:slug/admin/products` — Creates product.
- `PATCH /api/stores/:slug/admin/products/:productId` — Updates price, `in_stock`, name, category, or image.
- `DELETE /api/stores/:slug/admin/products/:productId` — Deletes product.
- `PATCH /api/stores/:slug/admin/settings` — Updates WhatsApp number, delivery zones, bank details, or store name.

## 6. Critical UX & Edge-Case Rules
1. **Instagram In-App Browser Safety:** Never rely solely on `window.open()` after an async API call. Always navigate to `/:slug/order-sent` with a prominent **"Open WhatsApp Now"** `<a href={whatsappUrl}>` button and a **"Copy Order Summary"** fallback button, in addition to triggering `window.location.href = whatsappUrl`.
2. **Server-Side Price Truth:** Never trust `price`, `subtotal`, or `total` sent from the client. Always fetch current `price_ngn` and `in_stock` from Postgres on `POST /orders`.
3. **Currency Formatting:** Store all prices as integers in Naira. Format in UI as `₦45,000` (`Intl.NumberFormat('en-NG')`).
4. **Mobile-First Performance:** Compress product images on upload (max 800px width) so storefronts load in <2 seconds on 3G/4G Nigerian mobile data.
5. **Out of Scope for v1:** Buyer accounts/login, Paystack/card checkout, multi-branch inventory, analytics charts, dark mode.

## 7. Vertical Build Slices
- **Slice 0:** DB schema, shared TypeScript types, `formatNaira`, Express `server.ts` bootstrap, and 1 seeded demo store (`/demo-scents`).
- **Slice 1:** Public mobile storefront (`/:slug`) with search, category pills, 2-column grid, and Out-of-Stock badges.
- **Slice 2:** LocalStorage cart (scoped by slug), sticky bottom cart bar, and checkout drawer with delivery zone selector.
- **Slice 3:** `POST /orders` server validation/logging + `wa.me` message builder + `/order-sent` fallback screen.
- **Slice 4:** Vendor 6-digit PIN auth (`/:slug/admin/login`) + tenant-scoped JWT cookie middleware.
- **Slice 5:** Mobile-first price sheet & stock manager (`/:slug/admin/products`) with 1-tap stock toggle and inline price edit.
- **Slice 6:** Order log & today's revenue strip (`/:slug/admin/orders`) + 1-tap status updates + pre-filled "WhatsApp Buyer" button.
- **Slice 7:** CLI/script vendor seeder (JSON -> Supabase) for spinning up 5 personalized Lagos vendor demos per day.