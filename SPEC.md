# ShopEasy — WhatsApp Order-to-Invoice & Live Price-Sheet Portal (Product & Technical Spec)

## 1. Overview
**ShopEasy** is a multi-tenant, mobile-first web application for Nigerian Instagram/WhatsApp vendors.
- **Buyers** visit `/:slug` (no login required), browse live Naira prices and stock status, build a cart, select a delivery zone, and tap **"Send Order on WhatsApp"**.
- **The System** validates prices/stock server-side, logs the order to PostgreSQL (Supabase) as `pending`, and hands off a pre-formatted, itemized order summary to the vendor's WhatsApp (`wa.me`).
- **Vendors** log into `/:slug/admin` with a 6-digit PIN to update prices inline, toggle items out of stock in one tap, upload compressed product photos, view today's logged orders, mark orders `paid`/`delivered`, manage store settings, and message buyers back on WhatsApp.

## 2. Tech Stack
- **Frontend (`client/`):** React 19, Vite, TypeScript, React Router, Tailwind CSS
- **Backend (`server/`):** Node.js, Express 5, TypeScript (entry point: `server/src/server.ts`), `@supabase/supabase-js` (service-role client), `zod` for request validation, `bcryptjs` + `jsonwebtoken` + `cookie-parser` (httpOnly cookies) for PIN auth, `multer` (memory storage) for product image uploads
- **Shared (`shared/`):** Shared TypeScript interfaces/types and `formatNaira(amount)` utility consumed by both `client/` and `server/`
- **Database & Storage:** Supabase (PostgreSQL + Supabase Storage `product-images` bucket for product images)
- **Deployment:** Frontend on Vercel / Cloudflare Pages; Backend on Render / Railway / Fly.io

## 3. Multi-Tenant Architecture
One codebase serves all vendors via URL slug:
- `/` — Minimal ShopEasy landing page with links to `/demo-scents` and `/demo-scents/admin/login`
- `/:slug` — Public mobile storefront
- `/:slug/order-sent` — Confirmation & fallback WhatsApp/copy screen
- `/:slug/admin/login` — Vendor 6-digit PIN login
- `/:slug/admin/orders` — Order log & today's revenue summary
- `/:slug/admin/products` — Live price sheet & stock manager
- `/:slug/admin/settings` — Store details, WhatsApp number, delivery zones, bank details

## 4. Database Schema (PostgreSQL / Supabase)
Defined in `server/supabase/schema.sql`.

### `vendors`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` (PK) | Default `gen_random_uuid()` |
| `slug` | `text` (UNIQUE) | URL identifier, e.g. `demo-scents`, `coles-bakeshop` |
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
| `vendor_id` | `uuid` (FK -> `vendors.id` ON DELETE CASCADE) | Indexed |
| `name` | `text` | Product title |
| `category` | `text` | Filter pill label |
| `price_ngn` | `integer` | Whole Naira amount (never float, `>= 0`) |
| `image_url` | `text` (nullable) | Compressed square image URL (Supabase Storage or external) |
| `in_stock` | `boolean` | Default `true` |
| `sort_order` | `integer` | Default `0` |
| `created_at` | `timestamptz` | Default `now()` |

### `orders`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` (PK) | Default `gen_random_uuid()` |
| `order_code` | `text` (UNIQUE) | Short readable code, e.g. `ORD-1042` |
| `vendor_id` | `uuid` (FK -> `vendors.id` ON DELETE CASCADE) | Indexed |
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

### System & Public Endpoints
- `GET /api/health` — Server health check.
- `GET /api/stores/:slug` — Returns public vendor profile (excludes `admin_pin_hash`) + products list ordered by `sort_order`, `created_at`.
- `POST /api/stores/:slug/orders` — Validates cart items against DB (recalculates prices server-side, rejects out-of-stock items), inserts `orders` row, returns `{ orderCode, total, whatsappUrl, formattedSummary }`.

### Admin Auth
- `POST /api/stores/:slug/admin/login` — Verifies 6-digit PIN, sets `httpOnly`, `SameSite=Lax` signed JWT cookie scoped to `vendor_id` (and `slug`).
- `POST /api/stores/:slug/admin/logout` — Clears session cookie.
- `GET /api/stores/:slug/admin/me` — Protected; returns authenticated public vendor profile for route-guard/session verification.

### Protected Admin Endpoints (Require valid cookie matching `:slug`'s `vendor_id`)
- `GET /api/stores/:slug/admin/orders?status=all` — Lists orders newest-first + today's summary stats (`ordersToday`, `pendingCount`, `paidRevenueToday` in Africa/Lagos time).
- `PATCH /api/stores/:slug/admin/orders/:orderId` — Updates order `status`.
- `POST /api/stores/:slug/admin/products` — Creates product.
- `PATCH /api/stores/:slug/admin/products/:productId` — Updates price, `in_stock`, name, category, `sort_order`, or `image_url`.
- `DELETE /api/stores/:slug/admin/products/:productId` — Deletes product.
- `POST /api/stores/:slug/admin/upload` — Accepts a client-compressed image (`multipart/form-data`, max 2MB), uploads to Supabase Storage under `<vendor_id>/`, and returns `{ imageUrl }`.
- `PATCH /api/stores/:slug/admin/settings` — Updates store name, WhatsApp number, accent color, logo URL, order notes placeholder, delivery zones, and bank details.

## 6. Critical UX & Edge-Case Rules
1. **Instagram In-App Browser Safety:** Never rely solely on `window.open()` after an async API call. Always navigate to `/:slug/order-sent` with a prominent **"Open WhatsApp Now"** `<a href={whatsappUrl}>` button and a **"Copy Order Summary"** fallback button, in addition to triggering `window.location.href = whatsappUrl`.
2. **Server-Side Price Truth:** Never trust `price`, `subtotal`, or `total` sent from the client. Always fetch current `price_ngn` and `in_stock` from Postgres on `POST /orders`.
3. **Currency Formatting:** Store all prices as integers in Naira. Format in UI as `₦45,000` (`Intl.NumberFormat('en-NG')`).
4. **Mobile-First Performance:** Compress product images client-side on upload (max 800px width, WebP/JPEG) before sending to `POST /api/stores/:slug/admin/upload` -> Supabase Storage so storefronts load in <2 seconds on 3G/4G Nigerian mobile data.
5. **Out of Scope for v1:** Buyer accounts/login, Paystack/card checkout, multi-branch inventory, analytics charts, dark mode.

## 7. Vertical Build Slices
- **Slice 0:** Supabase PostgreSQL schema (`server/supabase/schema.sql`), replace Mongoose with `@supabase/supabase-js`, shared TypeScript types & `formatNaira`, Tailwind CSS setup, Express `server.ts` bootstrap (`GET /api/health`, `GET /api/stores/:slug`), minimal `/` ShopEasy landing page, and 1 seeded demo store (`/demo-scents`).
- **Slice 1:** Public mobile storefront (`/:slug`) with vendor header/branding, search, category pills, 2-column product grid, and Out-of-Stock badges.
- **Slice 2:** LocalStorage cart (scoped by slug), sticky bottom cart bar, and checkout drawer with delivery zone selector, pickup-aware address validation, and live totals.
- **Slice 3:** `POST /api/stores/:slug/orders` server validation/logging + `wa.me` message builder + `/:slug/order-sent` fallback screen (auto-redirect + Open WhatsApp button + Copy Order Summary).
- **Slice 4:** Vendor 6-digit PIN auth (`/:slug/admin/login`), `POST /login`, `POST /logout`, `GET /me`, tenant-scoped JWT `httpOnly` cookie middleware, and mobile admin layout shell.
- **Slice 5:** Mobile-first price sheet & stock manager (`/:slug/admin/products`) with 1-tap stock toggle, inline price edit, product CRUD, and client-side 800px image compression + Supabase Storage upload.
- **Slice 6:** Order log & today's revenue strip (`/:slug/admin/orders`) + status filters + 1-tap status updates + pre-filled "WhatsApp Buyer" button.
- **Slice 7:** Mobile-first Store Settings (`/:slug/admin/settings`) for store name, WhatsApp number, accent color, delivery zones, bank details, and order notes placeholder.
- **Slice 8:** CLI/script vendor seeder (JSON -> Supabase) for spinning up 5 personalized Lagos vendor demos per day.

## 8. Environment Variables
- `server/.env` (template in `server/.env.example`):
  - `PORT` (default `5000`)
  - `CLIENT_URL` (e.g. `http://localhost:5173`, used for CORS with `credentials: true`)
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY` (server-only, never exposed to client)
  - `SUPABASE_STORAGE_BUCKET` (default `product-images`)
  - `JWT_SECRET`
- `client/.env` (template in `client/.env.example`):
  - `VITE_API_BASE_URL` (optional in dev when using Vite `/api` proxy; set to deployed backend URL in production)