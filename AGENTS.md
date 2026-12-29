# AGENTS.md — Coding Agent Instructions

## Project Context
This repository is a multi-tenant **WhatsApp Order-to-Invoice & Live Price-Sheet Portal** built for Nigerian SMEs.
- **Architecture:** Monorepo with `client/` (React + Vite + TypeScript + Tailwind CSS) and `server/` (Node.js + Express + TypeScript).
- **Entry Point:** Backend entry file MUST be named `server/src/server.ts` (never `index.ts`).
- **Source of Truth:** Always read `Spec.md` before implementing any slice.

## Working Rules
1. **Work strictly one slice at a time.** Do not build ahead into future slices or add out-of-scope features (no buyer auth, no Paystack integration, no dark mode, no analytics charts).
2. **Keep files small, modular, and readable.** Separate Express routes, controllers/services, middleware, and Zod schemas cleanly.
3. **Never skip server-side validation.** All request bodies must be validated with `zod`. Order totals and stock availability must always be verified against the database on the server.
4. **Enforce strict tenant isolation.** Every `/admin` route must verify that the authenticated JWT cookie's `vendorId` matches the `:slug` vendor being accessed. Never return `admin_pin_hash` in any API response.
5. **Design mobile-first (375px viewport primary).** Both buyers and Lagos vendors will use this almost exclusively on phones. Buttons and tap targets must be at least 44px tall; avoid horizontal scroll.
6. **Format Nigerian Naira cleanly.** Store prices as whole integers (`price_ngn`) and display via a shared `formatNaira(amount)` utility (`₦12,500`).
7. **WhatsApp handoff reliability.** Format `wa.me` URLs using `encodeURIComponent`, strip non-digits from phone numbers, and always pair auto-redirect with a visible fallback link and copy-to-clipboard button on `/order-sent`.

## Commands
- `cd server && npm run dev` — Start Express TypeScript server
- `cd client && npm run dev` — Start Vite React frontend
- `cd server && npm run seed` — Run demo vendor seed script
- `npm run typecheck` — Run `tsc --noEmit` across client and server before finishing any slice

## Definition of Done (Per Slice)
Before reporting a slice complete:
1. Run `tsc --noEmit` in both `client/` and `server/` with zero TypeScript errors.
2. Verify the new UI at 375px mobile width.
3. Summarize exactly which files were created/modified and how to test the slice manually.