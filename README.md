# OrderHub — Restaurant Ordering & Operations Platform

**Live demo:** https://orderhub-chi.vercel.app

> ⚠️ **Demo data only.** The restaurant, menu, prices, customers and orders are fictional and clearly labelled in the UI. No real people, phone numbers or businesses are used.

## The problem
Small and mid-size restaurants still run on paper tickets: orders get lost between table and kitchen, nobody knows which tables asked for the bill, stock-outs are discovered mid-service, and the owner has no live view of sales. Commercial POS suites (Toast, Square for Restaurants, Lightspeed) solve this but are priced per terminal and built for other markets.

OrderHub is a focused, Arabic-first (RTL) operations hub for an Egyptian restaurant: one screen for guests/waiters to order, one for the floor, one for the kitchen, and one for the manager — all updating **in real time**, priced in EGP with Egyptian VAT (14%) and dine-in service (12%).

## Features

### Core
- **Digital menu** — 20 dishes in 6 categories with EGP prices, search, category filters, vegetarian filter, spice levels, prep times, popularity and low-stock badges.
- **Ordering** — cart with quantities, dine-in (choose a table) or takeaway, customer name + optional Egyptian mobile validation, kitchen notes, live bill breakdown.
- **Table management** — floor map of 12 tables across 3 zones; each table is *free / occupied / bill requested*, with open-order totals, request-bill and pay-and-free actions.
- **Kitchen Display (KDS)** — tickets flow **New → Preparing → Ready → Served** with elapsed-time badges and a late-ticket warning after 15 minutes; cancelling is allowed before "ready".
- **Real-time sync** — orders and table state persist in `localStorage` and sync instantly across tabs/screens via the `storage` event + `BroadcastChannel`. Open the menu in one tab and the KDS in another: place an order and watch it land in the kitchen.
- **Billing** — subtotal, promo discount, 12% dine-in service, 14% VAT, grand total, per-person split.
- **Manager dashboard** — today's revenue/orders/active tickets/occupied tables, inventory control, promo list, recent orders, demo-data reset.
- **Sales reports** — 7-day revenue bar chart, top-selling items with revenue, average ticket, dine-in vs takeaway split.

### Added after comparing Toast / Square / Lightspeed
Researching leading restaurant POS platforms surfaced capabilities guests and managers now expect; OrderHub implements six of them:
1. **QR code per table** — each table generates a scannable QR (real code, generated in-browser) linking to `?table=N`, which pre-selects that table in the order form.
2. **Low-stock & "86" alerts** — inventory counts per dish, warnings at ≤5 portions, automatic sold-out state, manager restock (+5) and one-tap hide/show ("86") of a dish.
3. **Promo codes** — `WELCOME10` (10%), `STUDENT15` (15%), `FAMILY20` (20% over EGP 500), validated with clear Arabic errors.
4. **Reorder** — one tap puts a previous order back into the cart (capped at available stock).
5. **Printable invoice** — itemised bill modal with print stylesheet.
6. **Split the bill + prep-time estimate** — per-person share and an estimated kitchen time from the slowest dish + order volume.

## Demo manager account
| Email | Password |
|---|---|
| `manager@orderhub.demo` | `demo1234` |

Shown on the login screen too (with an autofill button). This is a front-end demo gate, not real authentication.

## Tech stack
- **React 18 + TypeScript + Vite** — Arabic RTL UI, custom "charcoal, saffron & tomato" identity, responsive mobile/desktop.
- **Node.js serverless API** in `api/` (Vercel Functions): `GET /api/health`, `GET /api/menu`, `POST /api/login` (demo), `POST /api/bill` (bill calculator), `GET /api/report`.
- **State**: `localStorage` + cross-tab sync; no database needed for the demo.
- **Accessibility & SEO**: skip link, labelled controls, `aria-live` toasts, visible focus, WCAG-AA-oriented contrast, meta/OG tags and JSON-LD.
- **QR generation**: `qrcode` package, fully client-side.

## Run locally
```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (Vitest)
npm run verify   # static checks: SEO / a11y / features / secrets
npm run build    # production build to dist/
```
The `api/` functions run on Vercel (`vercel dev` locally); without them the UI gracefully falls back to local mode and says so in the header.

## Tests
- **16 unit tests** (`src/lib/logic.test.ts`) covering bill math (subtotal/service/tax/discount order), promo rules incl. minimum spend, order-status transitions, form validation (name/table/cart/Egyptian mobile), low-stock detection, prep-time estimate, and report aggregation (7-day sales, top items, today's stats) over the seed data.
- **11 static verification checks** (`scripts/verify.mjs`) covering SEO tags, accessibility hooks, presence of every screen/feature, cross-tab sync code, API files, responsive/print CSS and absence of secrets.
- Production build verified; local preview smoke-tested.

## Project structure
```
api/            Vercel serverless functions (health, menu, login, bill, report)
src/App.tsx     All five screens: menu/order, tables, KDS, manager, reports
src/lib/logic.ts  Pure domain logic: billing, promos, transitions, reports
src/lib/data.ts   Fictional demo menu, tables and seed orders
src/lib/logic.test.ts  Vitest suite
scripts/verify.mjs     Static verification
```

## Roadmap
- Real backend + database (orders shared across devices, not just tabs) with WebSocket push instead of `BroadcastChannel`.
- Staff roles & PINs (waiter / kitchen / manager), shift reports and cash reconciliation.
- Online payment (card/wallet) and delivery-platform integrations.
- Ingredient-level inventory with recipe costing and supplier purchase orders.
- Reservations & waitlist, loyalty points, multi-branch reporting.

## Author
Built by **eslamabohamer** — full-stack developer (React, TypeScript, Node.js).
