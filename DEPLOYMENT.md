# Deployment Guide — Library Management System

This runbook explains how to deploy the **Library Management System** (`api/` NestJS backend + `client/` React Vite SPA) with **Neon PostgreSQL**.

> **Current Status:** Production-hardening code and configuration files are complete in the repository (`api/src/main.ts`, `api/src/cors.config.ts`, `api/prisma.config.ts`, `client/vercel.json`, `client/public/_redirects`). **Live cloud deployment to production hosting has not yet been executed.** Sections below clearly distinguish what is already prepared in the repository from steps you execute during deployment.

---

## Prepared Configuration vs. Pending Deployment Steps

| Component | Prepared in Repository | Pending Execution at Deploy Time |
| :--- | :--- | :--- |
| **Neon PostgreSQL** | `prisma/schema.prisma`, 3 committed migrations, idempotent `prisma/seed.ts`, `prisma.config.ts` (`DATABASE_URL` + `DIRECT_URL`) | Provision/target production Neon branch/database, run `prisma migrate deploy`, optionally run `prisma db seed` |
| **Backend (`api/`)** | Node `>=20.19.0` engine, `0.0.0.0` binding, `GET /health`, strict `CORS_ORIGIN`, `PrismaExceptionFilter`, `postinstall` & `build` scripts | Create cloud Node service, set production env vars, deploy & verify `/health` and CORS |
| **Frontend (`client/`)** | Node `>=20.19.0` engine, `VITE_API_URL` build config, `vercel.json`, `public/_redirects` | Deploy to Vercel or Netlify, set `VITE_API_URL`, add live frontend URL to backend `CORS_ORIGIN` |

---

## A. Neon PostgreSQL Setup & Migrations

### 1. Select or Create the Neon Database
1. Open the [Neon Console](https://console.neon.tech) and select or create your project and production branch.
2. Create an isolated PostgreSQL database (for example `library_db`).
3. Copy **both** connection strings for that branch/database:
   - **Pooled connection (`DATABASE_URL`):** Hostname includes `-pooler`. Append:
     ```text
     ?sslmode=require&channel_binding=require&connect_timeout=30&pool_timeout=30
     ```
   - **Direct unpooled connection (`DIRECT_URL`):** Standard compute hostname (without `-pooler`). Append:
     ```text
     ?sslmode=require&channel_binding=require&connect_timeout=30
     ```

> Why both? [api/prisma.config.ts](./api/prisma.config.ts) points runtime Prisma Client queries at the pooled `DATABASE_URL`, while Prisma CLI schema/migration commands use `DIRECT_URL` so advisory locks and DDL migrations run reliably outside PgBouncer pooling.

### 2. Verify Connectivity & Apply Migrations
Run these commands from `api/` (with `DATABASE_URL` and `DIRECT_URL` pointing to the target database):

```bash
cd api

# 1. Validate schema syntax
npx prisma validate

# 2. Check current migration state
npx prisma migrate status

# 3. Apply committed migrations safely (non-destructive)
npx prisma migrate deploy

# 4. Confirm all 3 migrations are applied
npx prisma migrate status
```

Expected committed migrations in `api/prisma/migrations/`:
1. `20261210130859_init`
2. `20261210162400_add_user_password_and_book_total_copies`
3. `20261210183840_add_borrow_tracking_and_bookings`

> **Never run `npx prisma migrate reset`** on a live database.

### 3. Initial Seeding (Only When Appropriate)
If the target database is new and needs starter catalog records and study spaces, run:

```bash
npx prisma db seed
```

`prisma/seed.ts` uses idempotent `upsert` statements to ensure **5 genres**, **16 books**, and **3 study spaces** (`Quiet Study Room`, `Group Discussion Room`, `Computer Workstation`) without wiping existing records or user accounts. Skip seeding if real production catalog data has already been entered.

---

## B. Backend Deployment (`api/`)

### Recommended Hosting Platforms
Any managed Node.js platform supporting Node `>=20.19.0` works well, such as **Render** (Web Service) or **Railway**.

### Service Configuration

| Setting | Value |
| :--- | :--- |
| **Root Directory** | `api` |
| **Node.js Version** | `>=20.19.0` (configured in `api/package.json` `engines.node`) |
| **Build Command** | `npm ci && npm run build` *(runs `postinstall` `prisma generate`, then `prisma generate && nest build`)* |
| **Pre-Deploy / Release Command** *(recommended)* | `npx prisma migrate deploy` *(keeps migrations separate from app startup)* |
| **Start Command** | `npm run start:prod` *(executes `node dist/main`)* |
| **Health Check Path** | `/health` |

### Required Backend Environment Variables

| Variable | Value / Notes |
| :--- | :--- |
| `DATABASE_URL` | Neon **pooled** `-pooler` PostgreSQL connection string (`sslmode=require&channel_binding=require&connect_timeout=30&pool_timeout=30`) |
| `DIRECT_URL` | Neon **direct** PostgreSQL connection string (`sslmode=require&channel_binding=require&connect_timeout=30`) |
| `JWT_SECRET` | High-entropy random secret (at least 32 characters; never reuse development secrets) |
| `NODE_ENV` | `production` |
| `PORT` | Managed automatically by host (fallback in `main.ts` is `3000`; server binds to `0.0.0.0`) |
| `CORS_ORIGIN` | Comma-separated exact HTTPS origins of the deployed frontend (e.g. `https://<pending-frontend-url>`), with no trailing slashes |
| `FINE_RATE_PER_DAY` | Numeric daily overdue fine rate (defaults to `50` if omitted) |

### Verify Backend Health & CORS
Once the backend service starts:

1. Request `GET https://<pending-backend-url>/health` -> expect `HTTP 200` with JSON `{"status":"ok","timestamp":"..."}` and no database URLs or secrets exposed.
2. After deploying the frontend and setting `CORS_ORIGIN`, send an `OPTIONS` preflight check from an allowed origin and confirm `Access-Control-Allow-Origin` matches your frontend domain while disallowed origins are rejected.

---

## C. Frontend Deployment (`client/`)

### Recommended Hosting Platforms
- **Vercel** (uses [client/vercel.json](./client/vercel.json): rewrites `/(.*)` to `/index.html`)
- **Netlify** (uses [client/public/_redirects](./client/public/_redirects): `/* /index.html 200`)

### Build Configuration

| Setting | Value |
| :--- | :--- |
| **Root Directory** | `client` |
| **Node.js Version** | `>=20.19.0` (configured in `client/package.json` `engines.node`) |
| **Build Command** | `npm ci && npm run build` |
| **Output Directory** | `dist` |

### Required Frontend Environment Variable

| Variable | Value / Notes |
| :--- | :--- |
| `VITE_API_URL` | Public HTTPS URL of your deployed backend API (for example `https://<pending-backend-url>`, without a trailing slash) |

*(Because Vite embeds `VITE_*` variables at build time, trigger a fresh frontend build whenever `VITE_API_URL` changes.)*

### Verify SPA Deep-Link Routing & CORS Integration
1. Update backend `CORS_ORIGIN` to the live frontend URL (`https://<pending-frontend-url>`), then redeploy or restart the backend service.
2. Directly open or refresh nested React routes such as `/books/<book-id>`, `/reading-list`, `/space-booking`, and `/admin/bookings` in the browser and confirm they load without HTTP 404 errors from the static host.

---

## D. Production Access Baseline & Post-Deployment Smoke Tests

### Production Access & Security Baseline

- **Public Read Endpoints:** `GET /health`, `GET /genres`, `GET /genres/:id`, `GET /books`, `GET /books/:id`
- **Authenticated Patron Endpoints (`JwtAuthGuard`):** `POST /borrow-requests`, `GET /bookings/spaces`, `GET /bookings/availability`, `POST /bookings`
- **Librarian-Only Endpoints (`JwtAuthGuard` + `RolesGuard` + `@Roles(Role.LIBRARIAN)`):**
  - `POST /genres`, `PATCH /genres/:id`, `DELETE /genres/:id` (`401` unauthenticated, `403` `PATRON`)
  - `POST /books`, `PATCH /books/:id`, `DELETE /books/:id` (`401` unauthenticated, `403` `PATRON`)
  - `GET /borrow-requests`, `PATCH /borrow-requests/:id/status`
  - `GET /bookings`, `PATCH /bookings/:id/status`

### Smoke Test Checklist

Execute these end-to-end verification steps against the deployed frontend and backend URLs (removing temporary test records afterward if needed):

1. **Health Check:** `GET https://<pending-backend-url>/health` returns `200 OK` (`status: "ok"`).
2. **Book & Genre Catalog Reads (Public):** Open `/` on the deployed frontend and verify `GET /genres`, `GET /genres/:id`, `GET /books`, and `/books/:id` succeed without authentication, including debounced search and genre filtering.
3. **Authentication:**
   - Register a temporary `PATRON` account via `/register` -> confirms redirect to `/login` without auto-issuing a token.
   - Log in via `/login` -> confirms JWT storage and authenticated navbar links.
4. **Reading List:** Add and remove books, refresh the page to confirm persistence, and confirm guest-to-account merge behavior on login.
5. **Borrow Requests & Overdue Fines:**
   - Submit a borrow request from `/reading-list` as `PATRON`.
   - Using a promoted `LIBRARIAN` account (promoted via Neon SQL/Prisma Studio, never via public registration), open `/admin/borrow-requests` and transition `PENDING` -> `APPROVED` -> `BORROWED` -> `RETURNED` (verify fine calculation when `returnedAt` is past `dueDate`).
6. **Weekly Space Calendar & Booking Conflicts:**
   - Open `/space-booking`, verify all active spaces load (`Quiet Study Room`, `Group Discussion Room`, `Computer Workstation`), navigate Previous/Current/Next weeks, select an open 1-hour slot, and submit a booking.
   - Verify the occupied slot shows as booked on refresh and rejects overlapping reservations (`HTTP 409`).
7. **Librarian Booking Administration:**
   - Open `/admin/bookings` as `LIBRARIAN`, confirm the test booking (`CONFIRMED`), then cancel it (`CANCELLED`).
   - Return to `/space-booking` and verify the cancelled slot is selectable again.
8. **Genre Write Authorization (`401` / `403` / `LIBRARIAN`):**
   - Confirm unauthenticated `POST /genres`, `PATCH /genres/:id`, and `DELETE /genres/:id` return `HTTP 401`.
   - Confirm authenticated `PATRON` `POST /genres`, `PATCH /genres/:id`, and `DELETE /genres/:id` return `HTTP 403`.
   - Confirm authenticated `LIBRARIAN` can create (`201`), update (`200`), and delete (`200`) a temporary test genre (cleaning it up afterward).
9. **Patron Admin-Route Restriction:** Log back in as `PATRON` and confirm `/admin/borrow-requests` and `/admin/bookings` are blocked in both UI navigation and backend API responses (`HTTP 403`).
