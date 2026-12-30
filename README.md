# Khet se Kitchen Tak

A complete direct-to-consumer store for India: storefront, backend API, payments and an admin dashboard.

**Four shops in one brand**

1. **Khet se Kitchen Tak** – kachi ghani mustard oil, wood-pressed groundnut oil and til oil. Every bottle ships with a 20 g jute potli of the seeds from the same harvest, and a batch code customers can trace online.
2. **Makhana** – raw phool makhana and roasted flavours.
3. **Cookies** – millet, atta and jaggery cookies.
4. **Mom & Kids** – zero or minimal-masala makhana, no-sugar/no-maida cookies for children, and a nourish mix for moms.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Server | Node.js 22 + Express, run as a Vercel Function | One codebase for local, Docker and Vercel |
| Database | Postgres: Neon in production, PGlite (embedded Postgres) locally and in tests | Same SQL everywhere, nothing to install locally |
| Payments | Razorpay Orders API + signature verification + webhook | UPI, RuPay, cards, net banking, wallets. Cash on delivery built in |
| Auth | scrypt password hashing + signed JWT | No external auth service needed |
| Storefront | Plain HTML/CSS/JS modules, no build step | Fast on Indian mobile networks, easy for anyone to edit |
| Security | helmet (CSP), rate-limited login, server-side price checks | Client prices are never trusted |

## Features

- Home page with mustard-field hero, the seed-potli story, farm-to-kitchen journey, bestsellers, Mom & Kids band, packaging story, newsletter.
- Shop by segment, search, sort, product pages with size variants, nutrition, ingredients and PIN-code delivery check.
- Cart drawer with free-shipping meter, coupons (`FIRSTHARVEST`, `KHET100`), GST-inclusive totals.
- Checkout with Indian address form, PIN validation, online payment (Razorpay) or COD (₹30 fee, up to ₹5,000).
- Customer accounts: register, log in, profile, saved addresses, change password, forgot/reset password by email.
- Orders: stock reserved at checkout, **Pay now** for unpaid online orders, unpaid orders released after 60 minutes, customer cancellation before packing.
- Tracking: guest tracking by order number + phone, dated status timeline, activity log, courier + AWB + tracking link added by the admin.
- Optional emails (Resend): order confirmation, status changes, password reset.
- **Trace your oil**: batch code lookup showing farm region, harvest/press/bottling dates and lab results.
- Admin dashboard (`/admin.html`): revenue and sales by segment, low stock, order search, status workflow with courier/AWB entry (cancel restocks automatically, COD marked paid on delivery), price/MRP/stock editing, hide/show products, customers, batch records.

## Run it locally

```bash
npm install
npm start            # http://localhost:3000 (data kept in ./data/pg)
npm test             # API tests on an in-memory database
```

Admin login locally: `admin@khetsekitchentak.in` / `ChangeMe@123`. Without Razorpay keys the store uses **demo payments** locally, so the whole flow can be tried. Demo payments are never offered on a production deployment.

To use your own settings, copy `.env.example` to `.env` and start with `node --env-file=.env server/index.js`.

## Deploy on Vercel (storefront + API + database)

The storefront is served from `dist/` and every `/api/*` request goes to the Express app in `api/index.js`.

1. **Database.** In the Vercel project open **Storage → Create Database → Neon (Postgres)** and connect it to the project. Vercel adds `DATABASE_URL` for you. Tables and products are created automatically on the first request.
2. **Environment variables** (Settings → Environment Variables, for Production and Preview):

   | Name | Value |
   |---|---|
   | `JWT_SECRET` | a long random string (required; the API refuses to start without it) |
   | `ADMIN_EMAIL` | the email you will log in to the admin with |
   | `ADMIN_PASSWORD` | a strong password. The admin account is only created when this is set |
   | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | from Razorpay Dashboard → Account & Settings → API Keys (test keys first, live keys later) |
   | `RAZORPAY_WEBHOOK_SECRET` | the secret you type when creating the webhook (step 3) |
   | `RESEND_API_KEY`, `MAIL_FROM` | optional: order and password-reset emails via resend.com, e.g. `MAIL_FROM=Khet se Kitchen Tak <orders@yourdomain.in>` |
   | `SITE_URL` | optional: your custom domain, used in email links (defaults to the Vercel production URL) |

3. **Razorpay webhook.** Razorpay Dashboard → Webhooks → Add: URL `https://<your-site>/api/webhooks/razorpay`, events `payment.captured`, `order.paid`, `payment.failed`, and the same secret as `RAZORPAY_WEBHOOK_SECRET`. This confirms payments even if the customer closes the browser.
4. **Redeploy** (Deployments → ⋯ → Redeploy) so the new variables are picked up. Open `/api/health`: it should show `"payments":"razorpay"`.

Without Razorpay keys, a production deployment offers cash on delivery only. If the API cannot be reached at all, the storefront falls back to a browser-only preview.

Docker / any VPS: `docker build -t kskt . && docker run -p 3000:3000 -v kskt-data:/app/data --env-file .env kskt` (uses `DATABASE_URL` if set, otherwise embedded Postgres in the volume).

## Project layout

```
api/           Vercel Function entry (wraps the Express app)
server/        Express app, routes (catalog, auth, orders, admin), Razorpay, email, Postgres schema + catalog sync
shared/        catalog.js (products, segments, batches, coupons) and pricing.js, used by server and browser
public/        storefront (index.html, css, js, img, fonts) and admin.html
tests/         node:test API tests
scripts/       build-static.js copies the storefront and admin into dist/ for Vercel
```

To change products, edit `shared/catalog.js` and deploy: new products and updated photos/descriptions are synced on the next start, while prices, stock and hidden/visible flags set in the admin are kept. `npm run seed -- --reset` rebuilds the catalog tables (never orders or users).

## Before launch

- Replace the sample ratings, reviews, batch records and story figures with real ones.
- Add your FSSAI licence number, GSTIN, real contact details and policy pages.
- Photos for the products that still use drawn illustrations.
- Switch Razorpay from test keys to live keys after KYC, and send a real ₹1 order end to end.
- Optional: WhatsApp/SMS updates (MSG91, Gupshup, AiSensy) and a shipping aggregator (Shiprocket, Delhivery) that fills in AWB numbers automatically.
