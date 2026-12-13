# My Bakery

A website for a neighborhood bakery, with an admin area for managing the inventory.

- **Public site:** hero slideshow, about section, testimonials, product catalog by category, Google Map and contact details.
- **Online pre-orders for pickup:** customers pick items, a pickup day and time, and pay online (Stripe) or at pickup. No account needed: they get a confirmation email with a private link to view or cancel.
- **Admin area** (`/admin`): manage products and photos; see each day's orders and prep list, mark orders ready or picked up, and cancel with automatic refunds.

**Stack:** React 18 + Vite + react-bootstrap (client), Node.js + Express 5 (server), PostgreSQL 18, Docker.

## Quick start with Docker

Requires Docker with Compose.

```bash
cp .env.example .env      # then fill in the values (see "Environment variables")
docker compose up -d --build
docker compose exec app node server/seed/seed.js   # categories, starter products, admin account
```

Open http://localhost:3000, or http://localhost:3000/admin to sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Emails sent by the app appear in Mailpit at http://localhost:8025 (with `COMPOSE_PROFILES=dev` and `SMTP_URL=smtp://mailpit:1025` in `.env`).

The app container applies database migrations on every start. All data, including product photos, lives in PostgreSQL in the `db-data` volume, so one database backup covers everything:

```bash
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > bakery.dump
```

## Local development

Requires Node.js 22.12+ and Docker (for PostgreSQL).

```bash
npm install
cp .env.example .env      # fill in the values
docker compose up -d db   # PostgreSQL on localhost:${POSTGRES_PORT:-5432}
npm run seed              # migrations + starter data + admin account
npm run dev               # Express on :3000 and Vite on :5173
```

Open http://localhost:5173. Vite forwards `/api` and `/images` requests to Express.

### Scripts (from the repo root)

| Command | What it does |
| --- | --- |
| `npm run dev` | Server (auto-restart on changes) and client dev server |
| `npm run build` | Production build of the client into `client/dist` |
| `npm run lint` | ESLint for client and server (zero warnings allowed) |
| `npm test` | Client UI tests (jsdom) and server API tests (needs the `db` container) |
| `npm run migrate` | Apply pending database migrations |
| `npm run seed` | Migrations, categories, starter products (only into an empty table), admin account |
| `npm start` | Start the server (serves the built client when `CLIENT_DIST` is set) |

## Environment variables

Create `.env` in the repo root. It is git-ignored. Template (save as `.env.example`):

```bash
# PostgreSQL (docker compose creates the database with these credentials).
# Use a URL-safe password: letters, digits, - _ . ~
POSTGRES_USER=bakery
POSTGRES_PASSWORD=change-me
POSTGRES_DB=bakery
# Host port for PostgreSQL (change if 5432 is already taken)
POSTGRES_PORT=5432

# Connection strings for local dev and tests (same credentials as above).
# The app container builds its own connection string from the POSTGRES_* values.
DATABASE_URL=postgres://bakery:change-me@localhost:5432/bakery
# Created automatically the first time `npm test` runs
TEST_DATABASE_URL=postgres://bakery:change-me@localhost:5432/bakery_test

# Long random string, at least 32 characters. Generate one with:
#   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
SESSION_SECRET=

# The single admin account, created or updated by the seed script.
# Password must be at least 12 characters.
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=

# Port for the server in local dev, and the published port for the Docker app
PORT=3000
APP_PORT=3000

# Public address of the site, used in email links and payment redirects
PUBLIC_URL=http://localhost:3000

# Email (required in production; the app won't start without it).
# Local testing: Mailpit catches every email (inbox at http://localhost:8025).
SMTP_URL=smtp://mailpit:1025
# Docker Compose profiles to start: "dev" runs Mailpit; add ",stripe" for the Stripe CLI.
COMPOSE_PROFILES=dev
# Production: your email provider's SMTP settings, e.g.
#   SMTP_URL=smtp://username:password@smtp.provider.com:587
EMAIL_FROM=My Bakery <orders@mybakery.local>
# Where new-order alerts go (optional)
BAKERY_NOTIFY_EMAIL=

# Stripe test-mode keys enable online payment (dashboard.stripe.com/test/apikeys).
# Without them, only "pay at pickup" is offered.
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

# Cloudflare Turnstile bot protection for the order form (optional locally,
# recommended in production). Cloudflare's always-pass test keys:
#   TURNSTILE_SITE_KEY=1x00000000000000000000AA
#   TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=

# Session cookies are HTTPS-only by default in Docker/production.
# Set to false to sign in over plain HTTP (e.g. the Docker app on localhost).
COOKIE_SECURE=false

# Number of reverse proxies in front of the app (set 1 behind nginx, a load balancer, etc.)
TRUST_PROXY=0
```

| Variable | Used by | Notes |
| --- | --- | --- |
| `DATABASE_URL` | server, seed | Required |
| `SESSION_SECRET` | server | Required, 32+ characters. Changing it signs everyone out |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | seed | Re-run the seed to change them. Any other admin is replaced, and all sessions are signed out |
| `UPLOAD_DIR` | migration 002 | Only for upgrading an install that stored photos as files (default `server/uploads`) |
| `CLIENT_DIST` | server | Path to the built client. Set in the Docker image |
| `COOKIE_SECURE` | server | Defaults to `true` when `NODE_ENV=production` |
| `TRUST_PROXY` | server | Needed for correct client IPs (login rate limit) behind a proxy |
| `LOGIN_RATE_LIMIT` | server | Failed logins allowed per IP per 15 minutes (default 10) |
| `PUBLIC_URL` | server | Base URL in emails and Stripe redirects |
| `SMTP_URL`, `EMAIL_FROM` | server | Outgoing email. Required in production. In development without `SMTP_URL`, emails are printed to the server log |
| `BAKERY_NOTIFY_EMAIL` | server | Receives an alert for every new order |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | server | Both needed for online payment |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | server | Bot check on the order form |
| `ORDER_RATE_LIMIT` | server | Orders allowed per IP per hour (default 10) |
| `SENT_EMAIL_RETENTION_DAYS` | server | Sent emails (which contain order links) are deleted after this many days (default 3) |
| `FAILED_EMAIL_RETENTION_DAYS` | server | Permanently failed emails are kept this long for troubleshooting (default 30) |
| `CUSTOMER_DATA_RETENTION_DAYS` | server | Customer name, email, phone and notes are removed from finished orders this many days after pickup (default 365) |
| `COMPOSE_PROFILES` | Docker Compose | `dev` starts Mailpit; `stripe` starts the Stripe CLI |

## Admin area

- **Sign in** at `/admin`. Sessions end after 8 hours of inactivity, and always 12 hours after signing in. Every admin request re-checks that the account still exists. The public site has no link to the admin area.
- **Add product:** name, category, price, optional description and a photo (JPEG, PNG or WebP up to 5 MB).
- **Edit:** change any field. Leave the photo empty to keep the current one.
- **Remove:** hides the product from the public site. Removed products stay in the database and appear under the *Removed* filter, where they can be restored.
- **Security:**
  - Passwords are stored as bcrypt hashes.
  - Sessions are kept in PostgreSQL. The session cookie is `HttpOnly` and `SameSite=Strict`.
  - Failed logins are rate-limited per IP.
  - Cross-origin write requests are rejected.

## Online ordering

**Rules** (in `server/src/ordering/schedule.js` and the category/product settings):

- **Pickup hours:** Tuesday–Sunday, 8 AM–5 PM, in one-hour windows. Closed Mondays.
- **Notice:** order by 6 PM for next-day pickup, up to 14 days ahead. Dates and times use the bakery's time zone (America/New_York).
- **Limits per order:** cakes and pies 2, mini tarts 5, breads, cookies and muffins 24. Packs are counted as packs (Croissant Basket of 6: max 4). Admins can change any product's limit.
- **Cakes must be paid online.** Other orders can be paid online or at pickup.
- **Prices** include tax and are always recalculated on the server.

**How it works:**

1. **No account:** customers enter name, email and phone at checkout.
2. **Pay at pickup:** the order is confirmed immediately.
3. **Pay online:** cards only, including Apple Pay and Google Pay.
   - The order waits for Stripe's signed confirmation (webhook) before it is confirmed.
   - If starting the payment fails, the order stays "awaiting payment", and submitting again continues with the same order.
   - "Complete payment" reuses an open checkout and only starts a new one once the previous one has expired. A payment made on an older checkout is still credited, and a second payment for the same order is refunded automatically.
   - A background check every 5 minutes settles checkouts whose confirmation never arrived, cancels abandoned ones (about 35 minutes after the checkout started), and retries failed refunds.
4. **Confirmation email:** it has a private link (`/orders/<token>`) for viewing or cancelling until 6 PM the day before pickup. Cancelling an online-paid order refunds it automatically.
   - Tokens are 256-bit values derived from a server secret; the database stores only a hash and a nonce.
   - Links stop working a week after pickup. Changing `SESSION_SECRET` invalidates existing links.
5. **Emails** are written to an outbox table in the same transaction as the order and sent by a background worker with retries, so an email outage never loses or blocks an order.
6. **Refunds:** Stripe is never called inside a database transaction. A cancelled order that still holds a payment is recorded as "refund pending" and refunded, with retries until it succeeds. The customer's cancellation email goes out once the refund is done.
7. **Data retention:** sent emails are deleted after 3 days. Customer details on finished orders are anonymized a year after pickup; totals and items are kept for sales history.

**Abuse protection:**

- An optional Turnstile bot check on the order form. Tokens are only accepted if they were issued for this site's hostname (from `PUBLIC_URL`) and the order form.
- Per-IP rate limits.
- One open pay-at-pickup order per email or phone.
- After a **no-show**, that customer must pay online.
- Retried or double-clicked submissions return the same order.

### Testing online payment locally

1. **Keys:** create a free Stripe account and copy the **test** secret key (`sk_test_…`) into `STRIPE_SECRET_KEY` in `.env`.
2. **Forward Stripe's events to your machine:** set `COMPOSE_PROFILES=dev,stripe` in `.env`, run `docker compose up -d`, then `docker compose logs stripe`. Copy the `whsec_…` webhook signing secret into `STRIPE_WEBHOOK_SECRET`.
3. **Restart:** run `docker compose up -d app`.
4. **Pay:** use the test card `4242 4242 4242 4242`, any future expiry date and any CVC.

### Admin: orders

- **`/admin/orders`:** shows one pickup day at a time, grouped by pickup window, with links to upcoming days.
- **Prep list:** the total of each product to bake for that day. **Print** gives a clean sheet for the kitchen.
- **Actions:** mark ready (emails the customer), mark paid (pay-at-pickup orders), picked up, no-show, and cancel (refunds online payments and emails the customer).

## Product photos

Photos are stored in PostgreSQL, in the `product_images` table (`bytea`), not as files:

- **Upload:** multer reads the upload into memory. sharp checks the real file contents, fixes orientation, resizes to at most 1600 px and re-encodes as WebP, which also strips metadata such as EXIF/GPS.
- **Save:** the photo and the product are written in one transaction, so a save either fully succeeds or changes nothing. Replacing a photo deletes the old one in the same transaction. Concurrent edits of a product are serialized with a row lock.
- **Integrity:** each product references its photo through a foreign key, so a photo can't be deleted while it's in use and there are no orphaned files.
- **Serving:** `GET /images/:id`. A photo's ID changes whenever the photo changes, so responses are cached for a year (`immutable`), and repeat requests are answered with `304 Not Modified` without touching the database.
- **Removed products** keep their photo, so they can be restored.

## API

All responses are JSON. Prices are in cents.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | | `{ status: "ok" }` when the database is reachable |
| GET | `/api/categories` | | `[{ key, label, heading }]` in display order |
| GET | `/api/products` | | Products on sale: `[{ id, category, name, description, priceCents, imageUrl }]` |
| GET | `/images/:id` | | Product photo (WebP), cached for a year |
| GET | `/api/products?include=removed` | admin | All products, plus `createdAt`, `updatedAt`, `removedAt` |
| POST | `/api/products` | admin | Multipart: `name`, `category`, `price` (e.g. `"4.50"`), `description`, `image` (required) |
| PATCH | `/api/products/:id` | admin | Multipart. Any subset of the fields above |
| DELETE | `/api/products/:id` | admin | Remove from public view (idempotent) |
| POST | `/api/products/:id/restore` | admin | Put a removed product back on sale |
| GET | `/api/ordering/options` | | Pickup dates and windows, whether online payment is available, Turnstile site key |
| POST | `/api/orders` | | Place an order: `{ items: [{ productId, quantity }], pickupDate, pickupHour, name, email, phone, notes?, paymentMethod: "online" \| "pickup", idempotencyKey, turnstileToken? }`. Returns `managePath` and, for online payment, `checkoutUrl` |
| GET | `/api/orders/:token` | link | Order status for the customer |
| POST | `/api/orders/:token/cancel` | link | Cancel (refunds online payments) |
| POST | `/api/orders/:token/checkout` | link | Resume an unfinished online payment |
| POST | `/api/stripe/webhook` | Stripe signature | Payment events from Stripe |
| GET | `/api/admin/orders?date=YYYY-MM-DD` | admin | A day's orders, prep list and upcoming days |
| POST | `/api/admin/orders/:id/status` | admin | `{ status: "ready" \| "picked_up" \| "no_show" \| "confirmed" }` |
| POST | `/api/admin/orders/:id/paid` | admin | Mark a pay-at-pickup order as paid |
| POST | `/api/admin/orders/:id/cancel` | admin | Cancel any open order (refunds online payments) |
| POST | `/api/auth/login` | | `{ email, password }` sets the session cookie |
| POST | `/api/auth/logout` | | Ends the session |
| GET | `/api/auth/me` | admin | `{ email }` of the signed-in admin |

Validation errors return `400` with `{ error, fields: { field: message } }`.

## Project structure

```
client/                 React app (Vite)
  src/admin/            admin area: login, inventory, orders (lazy-loaded bundle)
  src/cart/             cart state (browser storage), drawer and quantity controls
  src/ordering/         checkout and order status pages
  src/components/       public page sections
  src/hooks/            data fetching (TanStack Query): queries.js has every API query and cache key
  src/orders/           shared order status and payment labels
  src/bakery.js         the bakery's name, address, email and phone (edit here)
  src/api/client.js     fetch wrapper
server/
  src/app.js            Express app: security headers, sessions, routes, static files
  src/routes/           auth, products, categories, images, orders, admin orders, Stripe webhook
  src/ordering/         pickup schedule, cart pricing, order operations, payment reconciliation
  src/email/            outbox, templates and the sending worker
  src/payments/         Stripe adapter
  src/repos/            SQL queries
  migrations/           SQL migrations (node-pg-migrate)
  seed/                 seed script, starter data and photos
  test/                 API tests (Vitest + Supertest)
docker-compose.yml      db (PostgreSQL) and app; mailpit (dev profile) and stripe (stripe profile)
Dockerfile              multi-stage build: client build + server runtime
```

## Deploying

- Run behind HTTPS (for example a reverse proxy such as nginx or Caddy, or a platform load balancer). Keep `COOKIE_SECURE=true` and set `TRUST_PROXY=1`.
- In `docker-compose.yml`, PostgreSQL and the app are published on `127.0.0.1` only. Point your reverse proxy at `127.0.0.1:3000`. Set `APP_BIND=0.0.0.0` only if the app must be reachable directly, and remove PostgreSQL's `ports` entry on servers that don't need host access.
- Rate limits are counted in memory per app instance. With several instances behind a load balancer, each instance keeps its own count.

## Notes

- The testimonials in `client/src/components/Testimonies.jsx` are samples. Replace them with real customer reviews before launch.
- The email, phone and fax numbers in `client/src/bakery.js` are placeholders. The bakery's name and address also appear in `server/src/email/templates.js` for emails; keep the two in sync.
- Before going live with ordering:
  - set up a real email provider (`SMTP_URL`) with a verified sending domain
  - switch Stripe to live keys and a production webhook endpoint (`https://<your-domain>/api/stripe/webhook`)
  - enable Turnstile
  - confirm the pickup hours in `server/src/ordering/schedule.js`
  - check whether sales tax applies to your products
