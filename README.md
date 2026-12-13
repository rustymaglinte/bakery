# My Bakery

A website for a neighborhood bakery, with an admin area for managing the inventory.

- **Public site:** hero slideshow, about section, testimonials, product catalog by category, Google Map and contact details.
- **Admin area** (`/admin`): sign in to add, edit, remove and restore products, including photo uploads.

**Stack:** React 18 + Vite + react-bootstrap (client), Node.js + Express 5 (server), PostgreSQL 18, Docker.

## Quick start with Docker

Requires Docker with Compose.

```bash
cp .env.example .env      # then fill in the values (see "Environment variables")
docker compose up -d --build
docker compose exec app node server/seed/seed.js   # categories, starter products, admin account
```

Open http://localhost:3000, or http://localhost:3000/admin to sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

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

## Admin area

- **Sign in** at `/admin`. Sessions last 8 hours from the last activity. The public site has no link to the admin area.
- **Add product:** name, category, price, optional description and a photo (JPEG, PNG or WebP up to 5 MB).
- **Edit:** change any field. Leave the photo empty to keep the current one.
- **Remove:** hides the product from the public site. Removed products stay in the database and appear under the *Removed* filter, where they can be restored.
- **Security:**
  - Passwords are stored as bcrypt hashes.
  - Sessions are kept in PostgreSQL. The session cookie is `HttpOnly` and `SameSite=Strict`.
  - Failed logins are rate-limited per IP.
  - Cross-origin write requests are rejected.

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
| POST | `/api/auth/login` | | `{ email, password }` sets the session cookie |
| POST | `/api/auth/logout` | | Ends the session |
| GET | `/api/auth/me` | admin | `{ email }` of the signed-in admin |

Validation errors return `400` with `{ error, fields: { field: message } }`.

## Project structure

```
client/                 React app (Vite)
  src/admin/            admin area: login, dashboard, product form (lazy-loaded bundle)
  src/components/       public page sections
  src/hooks/            useProducts, useCategories, useApi
  src/api/client.js     fetch wrapper
server/
  src/app.js            Express app: security headers, sessions, routes, static files
  src/routes/           auth, products, categories, health
  src/repos/            SQL queries
  migrations/           SQL migrations (node-pg-migrate)
  seed/                 seed script, starter data and photos
  test/                 API tests (Vitest + Supertest)
docker-compose.yml      db (PostgreSQL) and app services
Dockerfile              multi-stage build: client build + server runtime
```

## Deploying

- Run behind HTTPS (for example a reverse proxy such as nginx or Caddy, or a platform load balancer). Keep `COOKIE_SECURE=true` and set `TRUST_PROXY=1`.
- In `docker-compose.yml`, PostgreSQL is published on `127.0.0.1` only. Remove the `ports` entry on servers that don't need host access.

## Notes

- The testimonials in `client/src/components/Testimonies.jsx` are samples. Replace them with real customer reviews before launch.
- The email and phone numbers in the footer are placeholders.
