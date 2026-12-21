# Khet se Kitchen Tak

A complete direct-to-consumer store for India: storefront, backend API, payments and an admin dashboard.

**Four shops in one brand**

1. **Khet se Kitchen Tak** – kachi ghani mustard oil, wood-pressed groundnut oil and til oil. Every bottle ships with a 20 g jute potli of the seeds from the same harvest, and a batch code customers can trace online.
2. **Makhana** – raw phool makhana and roasted flavours.
3. **Cookies** – millet, atta and jaggery cookies.
4. **Mom & Son** – zero or minimal-masala makhana, no-sugar/no-maida cookies for children, and a nourish mix for moms.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Server | Node.js 22 + Express | Simple, widely hosted in India (any VPS, Render, Railway, AWS Mumbai) |
| Database | SQLite via built-in `node:sqlite` | Zero setup, one file, easy backups. Swap for Postgres when you outgrow it |
| Payments | Razorpay Orders API + signature verification + webhook | UPI, RuPay, cards, net banking, wallets. Cash on delivery built in |
| Auth | scrypt password hashing + signed JWT | No external auth service needed |
| Storefront | Plain HTML/CSS/JS modules, no build step | Fast on Indian mobile networks, easy for anyone to edit |
| Security | helmet (CSP), rate-limited login, server-side price checks | Client prices are never trusted |

## Features

- Home page with mustard-field hero, the seed-potli story, farm-to-kitchen journey, bestsellers, Mom & Son band, packaging story, newsletter.
- Shop by segment, search, sort, product pages with size variants, nutrition, ingredients and PIN-code delivery check.
- Cart drawer with free-shipping meter, coupons (`FIRSTHARVEST`, `KHET100`), GST-inclusive totals.
- Checkout with Indian address form, PIN validation, online payment (Razorpay) or COD (₹30 fee, up to ₹5,000).
- Customer accounts with order history, guest order tracking by order number + phone.
- **Trace your oil**: batch code lookup showing farm region, harvest/press/bottling dates and lab results.
- Admin dashboard (`/admin.html`): revenue and sales by segment, low stock, order status workflow (cancel restocks automatically), price/MRP/stock editing, hide/show products, customers, batch records.

## Run it

```bash
npm install
npm start            # http://localhost:3000
npm test             # API + pricing tests
```

Admin login on first start: `admin@khetsekitchentak.in` / `ChangeMe@123` (set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` before going live).

Without Razorpay keys the store runs in **demo payment mode** so the whole flow can be tried. To take real payments, copy `.env.example` to `.env`, add your keys and start with:

```bash
node --env-file=.env --disable-warning=ExperimentalWarning server/index.js
```

In the Razorpay dashboard, point a webhook for `payment.captured` at `https://your-domain/api/webhooks/razorpay`.

Docker: `docker build -t kskt . && docker run -p 3000:3000 -v kskt-data:/app/data --env-file .env kskt`

### Vercel (storefront preview)

`vercel.json` deploys the **static storefront** (`npm run build:static` → `dist/`). With no backend, the store runs in preview mode: catalog from `shared/catalog.js`, basket, demo checkout and order tracking kept in the visitor's browser. The admin dashboard and real payments are not included.

The full backend (orders, accounts, admin, Razorpay) needs a host with a persistent disk for the SQLite file, such as Render, Railway, Fly.io or a VPS, using the Docker image above.

## Project layout

```
server/        Express app, routes (catalog, auth, orders, admin), Razorpay, SQLite schema + seed
shared/        catalog.js (products, segments, batches, coupons) and pricing.js, used by server and browser
public/        storefront (index.html, css, js, img, fonts) and admin.html
tests/         node:test API tests
scripts/       build-static.js builds a backend-free preview into dist/
```

To change products, edit `shared/catalog.js` and run `npm run seed` (this resets catalog tables, not orders or users), or edit prices and stock live in the admin.

## Before launch

- Replace the sample ratings, reviews, batch records and story figures with real ones.
- Add your FSSAI licence number, GSTIN, real contact details and policy pages.
- Real product photos for makhana, cookies and the Mom & Son range (they currently use drawn illustrations in the same style as the oil pack).
- Hook up order emails/WhatsApp (e.g. MSG91, Gupshup or AiSensy) and a shipping aggregator (Shiprocket, Delhivery) where `orders.js` marks orders shipped.
