# ShopEasy Vendor Seeder (`server/seeds/`)

Spin up personalized Lagos vendor demo storefronts directly from JSON files into Supabase.

## Quick Commands

Run from either the **repo root** or inside **`server/`**:

```bash
# 1. Validate a vendor JSON file & local image paths without touching Supabase
npm run seed:vendor -- server/seeds/sample-vendor.json --dry-run

# 2. Seed a single vendor demo into Supabase
npm run seed:vendor -- server/seeds/sample-vendor.json

# 3. Seed an entire folder of vendor JSON files in one batch (e.g. 5 prospects/day)
npm run seed:vendor -- server/seeds/daily-batch/

# 4. Print production links for outreach DMs & prune removed products
npm run seed:vendor -- server/seeds/sample-vendor.json --replace-products --base-url https://your-shopeasy-domain.com
```

> **Note:** A single `.json` file can contain either **one vendor object** `{ ... }` or an **array of vendor objects** `[ { ... }, { ... } ]`.

---

## JSON Field Reference

| Field | Required | Notes |
|---|---|---|
| `slug` | Yes | Lowercase URL slug (`a-z`, `0-9`, `-`), e.g. `"coles-bakeshop"` |
| `name` | Yes | Store display name |
| `whatsapp_number` | Yes | Accepts `2348101700833`, `+234 810...`, or Nigerian local `0810 170 0833` (auto-normalized to `234...`) |
| `admin_pin` | Yes | Exact 6-digit string (hashed with `bcryptjs` on seed) |
| `accent_color` | No | Hex brand color (`#9a3412`), defaults to `#111827` |
| `logo_url` | No | `https://...` URL, local image path relative to JSON (e.g. `"./logos/store.png"`), or `null` |
| `delivery_zones` | No | Array of `{ "label": string, "fee": integer }` (include `"Pickup"` in label to make address optional) |
| `bank_details` | No | Plain-text bank name, account number, and account name |
| `order_notes_placeholder` | No | Niche prompt shown in buyer checkout (e.g. `"Cake inscription / delivery time"`) |
| `products` | Yes | Non-empty array of product objects (unique `name` per store) |

### Product Fields
- `name` *(required)* — Product title
- `category` *(required)* — Filter pill category
- `price_ngn` *(required)* — Whole integer Naira price (never decimals)
- `image_url` *(optional)* — `https://...` URL, local image path relative to the JSON file (`"./photos/cake.jpg"`), or `null`
- `in_stock` *(optional, default `true`)* — Boolean stock flag
- `sort_order` *(optional)* — Integer sort order; automatically defaults to array order (`1, 2, 3...`) when omitted

---

## Local Image Uploads

If you save photos from a prospect's Instagram page next to their JSON file (e.g. `server/seeds/prospects/photos/cake.jpg`), reference them using a relative path:

```json
"image_url": "./photos/cake.jpg"
```

The seeder automatically validates JPEG/PNG/WebP magic bytes (≤ 2MB) and uploads each file into Supabase Storage under `<vendor_id>/<uuid>.<ext>`.

## Re-Seeding Behavior

- **Default (safe upsert):** Updates vendor settings & matching product names in place while keeping any extra products the vendor manually added inside their admin portal.
- **`--replace-products`:** Deletes existing products in Supabase that are no longer listed in the JSON file (and cleans up their vendor-owned Supabase Storage photos).
