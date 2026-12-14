# Library Management System (LibraryHub)

An individual full-stack Library Management System capstone built with **NestJS 12**, **Prisma ORM 6**, **PostgreSQL (Neon)**, and **React 19 + Vite 8**, aligned with **UN Sustainable Development Goal 4: Quality Education**.

> **Project Identity & Deployment Status:** **LibraryHub** is an independent student capstone and educational demonstration project (not affiliated with Jisc or any institutional/commercial library service). Production hosting is deployed on Vercel (frontend) and Render (backend) with Neon PostgreSQL. **Google Safe Browsing review is currently pending** following same-origin proxy, security header, and transparency hardening; do not treat the warning as cleared until Google confirms clearance.

---

## Table of Contents

1. [Project Overview & Problem Statement](#project-overview--problem-statement)
2. [UN SDG 4: Quality Education Alignment](#un-sdg-4-quality-education-alignment)
3. [Project Objectives](#project-objectives)
4. [User Roles](#user-roles)
5. [Key Features](#key-features)
6. [Technology Stack](#technology-stack)
7. [System Architecture](#system-architecture)
8. [Repository Folder Structure](#repository-folder-structure)
9. [Database Model Overview & Schema Decisions](#database-model-overview--schema-decisions)
10. [Local Development Prerequisites](#local-development-prerequisites)
11. [Installation](#installation)
12. [Environment Configuration](#environment-configuration)
13. [Database Migrations & Seeding](#database-migrations--seeding)
14. [Running the Application](#running-the-application)
15. [Running Automated Tests](#running-automated-tests)
16. [API Endpoints & Postman Collection](#api-endpoints--postman-collection)
17. [Security & Validation Features](#security--validation-features)
18. [Verification & Testing Summary](#verification--testing-summary)
19. [Deployment Status & Live URLs](#deployment-status--live-urls)
20. [Screenshots](#screenshots)
21. [Related Documentation](#related-documentation)

---

## Project Overview & Problem Statement

Small academic, school, and community libraries often rely on manual registers or disconnected spreadsheets to track book inventory, student borrowing, overdue fines, and study-room reservations. That leads to double-booked study rooms, untracked overdue loans, slow book discovery, and poor visibility into what materials are available.

**LibraryHub** solves these problems with a unified REST API and single-page web application where patrons can search and filter the catalog, build a persistent reading list, submit multi-book borrow requests, inspect live study-space availability on a weekly calendar, and reserve rooms without scheduling conflicts—while librarians manage catalog inventory, borrow request lifecycles, overdue fine calculation, and space booking approvals.

---

## UN SDG 4: Quality Education Alignment

This project aligns with **United Nations Sustainable Development Goal 4 (Quality Education)**—specifically expanding equitable access to learning resources and safe, inclusive study environments:

- **Equitable Access to Learning Materials:** Searchable, genre-filtered catalog browsing requires no login so learners can discover textbooks and reference titles immediately.
- **Structured Book Lending & Fair Accountability:** Digital borrow requests (`PENDING` -> `APPROVED` -> `BORROWED` -> `RETURNED`) and transparent overdue fine calculation protect shared inventory so books remain available across cohorts.
- **Fair Study Space Allocation:** Real-time weekly space availability (`08:00`–`20:00`, Monday–Sunday) with database-enforced conflict prevention gives students reliable access to quiet study rooms, group discussion rooms, and computer workstations without double-booking or exposure of patron personal data.

---

## Project Objectives

- Provide a public, debounced catalog search with genre filtering and server-side pagination.
- Persist patron reading lists locally (including guest-to-account merging) and submit multi-book borrow requests atomically.
- Enforce role-based access control separating `PATRON` and `LIBRARIAN` workflows with bcrypt password hashing and JWT authentication.
- Prevent double-booked study spaces using `Serializable` PostgreSQL transactions and display non-PII hourly slot availability on an interactive weekly calendar.
- Deliver automated frontend, backend unit, and backend E2E test suites alongside production-hardened configuration for Neon PostgreSQL, Node.js hosting, and SPA static hosting.

---

## User Roles

| Role | Registration & Assignment | Core Capabilities |
| :--- | :--- | :--- |
| **`PATRON`** | Assigned automatically on `POST /auth/register` (self-registration as `LIBRARIAN` is blocked) | Browse/search catalog, manage reading list, submit borrow requests from reading list, view study-space weekly availability, create hourly study-space bookings |
| **`LIBRARIAN`** | Promoted directly in the database (cannot be self-assigned via registration) | All `PATRON` capabilities plus create/update/delete genres and books, view and transition all borrow requests (calculating late fines on return), view all space bookings, and confirm or cancel bookings |

---

## Key Features

- **User Registration & JWT Authentication:** Registration validates input, hashes passwords with `bcrypt`, assigns `PATRON`, and blocks duplicate accounts. Login issues a signed JWT (`1h` expiry) without returning password hashes.
- **Book & Genre Management:** Public read endpoints (`GET /genres`, `GET /genres/:id`, `GET /books`, `GET /books/:id`) with librarian-protected write endpoints (`POST`, `PATCH`, `DELETE`) for both `Genre` and `Book`.
- **Search, Filtering & Pagination:** Case-insensitive search across book `title` and `author`, dynamic `genreId` filtering, and server-side `page`/`limit` pagination (`skip`/`take`) with debounced (`350ms`) frontend input.
- **Reading List & Local Persistence:** Context + `useReducer` reading list persisted in `localStorage` (`libraryhub_reading_list` for guests, scoped storage per authenticated user) with automatic guest-to-account merge on login and `ADD_BOOK`, `REMOVE_BOOK`, and `CLEAR_LIST` actions.
- **Borrow Requests & Librarian Administration:** Patrons submit multi-book borrow requests; librarians inspect all requests and advance statuses through `PENDING` -> `APPROVED` / `REJECTED` -> `BORROWED` -> `RETURNED` via `/admin/borrow-requests`.
- **Fine Calculation:** Pure `calculateFine(dueDate, returnDate, ratePerDay)` utility computes `Math.ceil` overdue days multiplied by `FINE_RATE_PER_DAY` (default `50` / KSh 50 per day), returning `0` when returned on or before `dueDate`.
- **Library Study-Space Bookings:** Supports seeded study spaces (`Quiet Study Room`, `Group Discussion Room`, `Computer Workstation`), hourly booking submissions, and overlap rejection (`409 Conflict`) using PostgreSQL `Serializable` transactions.
- **Visual Weekly Booking Availability Calendar:** Interactive Monday–Sunday (`08:00`–`20:00`, 1-hour slots) calendar (`WeeklyBookingCalendar.jsx`) with Previous/Current/Next week navigation, distinct visual states for available, `PENDING`, `CONFIRMED`, and past slots, and exclusion of `CANCELLED` bookings and patron PII from availability responses.
- **Librarian Booking Confirmation & Cancellation:** Librarians manage all patron reservations on `/admin/bookings`, transitioning bookings to `CONFIRMED` or `CANCELLED` via `PATCH /bookings/:id/status`; cancelled slots immediately become bookable again.
- **Patron Activity Tracking (`/my-activity`):** Any authenticated user (patron or librarian) can see their own borrow requests and space bookings, with the latest librarian-set statuses, due/return dates, and fines. Data comes from `GET /borrow-requests/mine` and `GET /bookings/mine`, auto-refreshes every 30 seconds, and has a manual Refresh button. Calendar dates are displayed without one-day shifts in Africa/Nairobi.
- **Role-Based Access Control:** Backend `JwtAuthGuard` + `RolesGuard` (`@Roles(Role.LIBRARIAN)`) and frontend `ProtectedRoute` + `AdminRoute` guards protect patron and librarian routes respectively.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19 (`^19.0.0`), Vite 8 (`^8.0.0`), React Router DOM 7 (`^7.0.0`), CSS |
| **Backend** | NestJS 12 (`^12.0.1`), TypeScript (`^6.0.2`), Passport (`passport-jwt`), `bcrypt`, `class-validator`, `class-transformer`, `dotenv` |
| **Database & ORM** | PostgreSQL (Neon serverless), Prisma ORM `6.19.3` (`@prisma/client` + `prisma` CLI with `prisma.config.ts`) |
| **Testing & Linting** | Backend: Jest (`^30.0.0`), Supertest (`^7.2.2`), `oxlint` (`^1.58.0`); Frontend: Vitest (`5.1.2`), React Testing Library (`16.3.3`), `@testing-library/user-event` (`14.6.15`), `@testing-library/jest-dom` (`8.0.0`), `jsdom` (`31.2.0`) |
| **Runtime** | Node.js `>=20.19.0` |

---

## System Architecture

```mermaid
flowchart LR
    User["Patron / Librarian Browser"] -->|"React 19 + Vite 8 SPA"| Client["Client App (React Router 7, AuthContext, ReadingListContext)"]
    Client -->|"HTTPS REST + Bearer JWT"| CORS["CORS Origin Allowlist + ValidationPipe"]
    CORS --> API["NestJS 12 API (0.0.0.0:PORT)"]
    API -->|"JwtAuthGuard + RolesGuard"| Controllers["Controllers (Auth, Genres, Books, BorrowRequests, Bookings)"]
    Controllers --> PrismaFilter["PrismaExceptionFilter (503 on Transient Errors)"]
    Controllers --> PrismaSvc["PrismaService (PrismaClient 6.19.3)"]
    PrismaSvc -->|"DATABASE_URL (Neon Pooled Host)"| Neon["Neon PostgreSQL (library_db)"]
    CLI["Prisma CLI (migrate deploy / seed)"] -->|"DIRECT_URL (Neon Unpooled Host)"| Neon
```

- **Frontend (`client/`):** React SPA communicating exclusively via `import.meta.env.VITE_API_URL`, storing `access_token` and safe `user` metadata in `localStorage`, guarding patron routes with `ProtectedRoute`, and restricting librarian views with `AdminRoute`.
- **Backend REST API (`api/`):** Modular NestJS application exposing `/health`, `/auth`, `/genres`, `/books`, `/borrow-requests`, and `/bookings`, protected globally by `ValidationPipe({ whitelist: true })`, environment-driven CORS, and global `PrismaExceptionFilter`.
- **Database (`Neon PostgreSQL`):** Isolated `library_db` database accessed at runtime through Neon's `-pooler` endpoint (`DATABASE_URL`) and migrated via Neon's direct endpoint (`DIRECT_URL`).
- **Authentication & Authorization:** Passwords hashed with `bcrypt`; JWT tokens signed with `JWT_SECRET` and verified via `JwtStrategy` (`PassportStrategy(Strategy)`), followed by `@Roles(Role.LIBRARIAN)` enforcement in `RolesGuard`.

---

## Repository Folder Structure

```text
library-management-system/
├── api/
│   ├── .env.example
│   ├── nest-cli.json
│   ├── package.json
│   ├── prisma.config.ts
│   ├── tsconfig.json
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.ts
│   │   └── migrations/
│   │       ├── 20261210130859_init/
│   │       ├── 20261210162400_add_user_password_and_book_total_copies/
│   │       ├── 20261210183840_add_borrow_tracking_and_bookings/
│   │       └── migration_lock.toml
│   ├── src/
│   │   ├── app.controller.ts
│   │   ├── app.module.ts
│   │   ├── app.service.ts
│   │   ├── cors.config.ts
│   │   ├── main.ts
│   │   ├── auth/
│   │   ├── bookings/
│   │   ├── books/
│   │   ├── borrow-requests/
│   │   ├── genres/
│   │   └── prisma/
│   └── test/
│       ├── app.e2e-spec.ts
│       ├── assignment2.e2e-spec.ts
│       ├── assignment5.e2e-spec.ts
│       └── jest-e2e.json
├── client/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vercel.json
│   ├── vite.config.js
│   ├── vitest.config.js
│   ├── public/
│   │   └── _redirects
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       ├── index.css
│       ├── components/
│       ├── context/
│       ├── pages/
│       └── test/
│           └── setup.js
├── docs/
│   └── postman_collection.json
├── CONTRIBUTIONS.md
├── DEPLOYMENT.md
└── README.md
```

---

## Database Model Overview & Schema Decisions

Defined in [api/prisma/schema.prisma](./api/prisma/schema.prisma):

- **Enums:**
  - `Role`: `PATRON`, `LIBRARIAN`
  - `BorrowStatus`: `PENDING`, `APPROVED`, `REJECTED`, `BORROWED`, `RETURNED`
  - `BookingStatus`: `PENDING`, `CONFIRMED`, `CANCELLED`
- **Models:**
  - `User`: Stores `id` (`cuid`), `name`, unique `email`, hashed `password`, `role` (default `PATRON`), `borrowRequests`, and `bookings`.
  - `Genre`: Stores `id` (`cuid`), unique `name`, and `books`.
  - `Book`: Stores `id` (`cuid`), `title`, `author`, unique `isbn`, `description`, `publishedYear`, `totalCopies` (default `1`), required `genreId` foreign key to `Genre`, and implicit many-to-many relation `borrowRequests`.
  - `BorrowRequest`: Tracks `userId`, `status` (default `PENDING`), optional `dueDate`, optional `returnedAt`, `fineAmount` (`Decimal(10, 2)`, default `0.00`), indexed on `userId`, `status`, and `dueDate`, with relation `"BorrowRequestBooks"` to `Book`.
  - `Space`: Stores study spaces (`id`, unique `name`, `description`, `capacity`, `isActive`).
  - `Booking`: Stores `userId`, `spaceId`, `bookingDate` (`@db.Date`), `startTime` (`HH:mm`), `endTime` (`HH:mm`), and `status` (default `PENDING`), indexed on `[spaceId, bookingDate, status]` and `[userId, bookingDate]`.

### Schema Decisions

- **`cuid()` string primary keys:** All models use `@id @default(cuid())` for collision-resistant, URL-safe identifiers across API endpoints and client routes.
- **Required `Book -> Genre` relationship (`onDelete: Restrict`):** Every book belongs to an existing genre via a required `genreId` FK, preventing orphaned catalog entries or accidental deletion of genres with assigned books.
- **Named implicit many-to-many for `BorrowRequest <-> Book`:** Relation `"BorrowRequestBooks"` enables multi-book borrow requests submitted directly from a patron's reading list without maintaining an extra join model.
- **Non-destructive referential rules on `BorrowRequest` and `Booking`:** `onDelete: Restrict` preserves historical audit trails, overdue fines, and space utilization records; bookings are cancelled via `BookingStatus.CANCELLED` rather than row deletion.
- **Pooled runtime + direct CLI URL split:** Configured via [api/prisma.config.ts](./api/prisma.config.ts) (`engine: "classic"`, `datasource.url`, and `datasource.directUrl`).

---

## Local Development Prerequisites

- **Node.js:** `>=20.19.0` (declared in both `api/package.json` and `client/package.json`)
- **npm:** Included with Node.js
- **PostgreSQL Database:** A [Neon](https://neon.tech) PostgreSQL project with an isolated database (e.g., `library_db`) providing both a `-pooler` runtime string and a direct unpooled string.

---

## Installation

Install dependencies for both the backend and frontend:

```bash
# Backend
cd api
npm install

# Frontend
cd ../client
npm install
```

*(Note: `api/package.json` includes `"postinstall": "prisma generate"`, which generates the Prisma Client automatically after `npm install`.)*

---

## Environment Configuration

Create `api/.env` from [api/.env.example](./api/.env.example) and `client/.env` from [client/.env.example](./client/.env.example). Never commit `.env` files.

### Backend (`api/.env`)

| Variable | Required | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | **Pooled** Neon connection string (`-pooler` hostname) used at runtime by NestJS `PrismaClient`. Include `sslmode=require&channel_binding=require&connect_timeout=30&pool_timeout=30`. |
| `DIRECT_URL` | Yes | **Direct (unpooled)** Neon connection string (no `-pooler`) used by Prisma CLI commands (`migrate deploy`, `db seed`). Include `sslmode=require&channel_binding=require&connect_timeout=30`. |
| `JWT_SECRET` | Yes | Secret key used by `@nestjs/jwt` and `PassportStrategy` to sign and verify JWTs. |
| `PORT` | Optional | HTTP port the NestJS server binds to on `0.0.0.0` (defaults to `3000`). |
| `CORS_ORIGIN` | Optional | Comma-separated allowed browser origins (defaults to `http://localhost:5173` in non-production environments; must be explicitly configured when `NODE_ENV=production`). |
| `FINE_RATE_PER_DAY` | Optional | Numeric overdue fine rate per day in KSh (defaults to `50` when omitted). |

### Frontend (`client/.env`)

| Variable | Required | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | Yes | Base URL of the NestJS API: `http://localhost:3000` in local development (`client/.env`), or `/api` in Vercel production so requests route through the same-origin `/api/:path*` proxy configured in [client/vercel.json](./client/vercel.json). |

---

## Database Migrations & Seeding

Run all Prisma commands inside `api/`:

```bash
cd api

# Validate schema syntax and relations
npx prisma validate

# Apply committed migrations safely (uses DIRECT_URL via prisma.config.ts)
npx prisma migrate deploy

# Verify migration state
npx prisma migrate status

# Generate Prisma Client
npx prisma generate

# Seed initial records idempotently (5 genres, 16 books, 3 study spaces)
npx prisma db seed
```

> **Database Safety:** `prisma/seed.ts` uses idempotent `upsert` operations and preserves existing data. Never run `prisma migrate reset` against a live or shared database.

---

## Running the Application

Start both servers in separate terminals:

```bash
# Terminal 1: Backend API (http://localhost:3000)
cd api
npm run start:dev

# Terminal 2: Frontend SPA (http://localhost:5173)
cd client
npm run dev
```

For a local production build check:

```bash
# Backend production build & start
cd api
npm run build
npm run start:prod

# Frontend production bundle
cd ../client
npm run build
```

---

## Running Automated Tests

### Backend (`api/`)

```bash
cd api
npx tsc --noEmit     # TypeScript typecheck
npm run lint         # oxlint --type-aware src/ test/
npm test             # Jest unit tests
npm run test:e2e     # Jest E2E tests (mocked PrismaService)
```

### Frontend (`client/`)

```bash
cd client
npm test             # Vitest + React Testing Library (vitest run)
npm run build        # Verify Vite production bundle
```

---

## API Endpoints & Postman Collection

A complete Postman Collection v2.1 covering every endpoint below is included at [docs/postman_collection.json](./docs/postman_collection.json).

| Group | Method & Path | Access | Notes |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /health` | Public | Returns `{ status: "ok", timestamp }` without DB secrets |
| **Auth** | `POST /auth/register` | Public | Creates `PATRON` user; excludes password from response |
| **Auth** | `POST /auth/login` | Public | Returns `{ access_token, user }` |
| **Genres** | `GET /genres`, `GET /genres/:id` | Public | List or inspect genres |
| **Genres** | `POST /genres`, `PATCH /genres/:id`, `DELETE /genres/:id` | `LIBRARIAN` (`JwtAuthGuard` + `RolesGuard`) | Create, update, or delete genres (`401` unauthenticated, `403` `PATRON`) |
| **Books** | `GET /books`, `GET /books/:id` | Public | Supports `?genreId=&search=&page=&limit=` |
| **Books** | `POST /books`, `PATCH /books/:id`, `DELETE /books/:id` | `LIBRARIAN` (`JwtAuthGuard` + `RolesGuard`) | Catalog management |
| **Borrow Requests** | `POST /borrow-requests` | Authenticated (`JwtAuthGuard`) | Submit `{ bookIds: string[] }` |
| **Borrow Requests** | `GET /borrow-requests/mine` | Authenticated (`JwtAuthGuard`) | Returns only the caller's own requests (user ID taken from the JWT), newest first, with books, status, due date, return date, and fine |
| **Borrow Requests** | `GET /borrow-requests`, `PATCH /borrow-requests/:id/status` | `LIBRARIAN` (`JwtAuthGuard` + `RolesGuard`) | Manage lifecycle & compute late fines |
| **Bookings** | `GET /bookings/spaces` | Authenticated (`JwtAuthGuard`) | Lists active study spaces |
| **Bookings** | `GET /bookings/mine` | Authenticated (`JwtAuthGuard`) | Returns only the caller's own bookings (user ID taken from the JWT), newest first, with space, date, time slot, and status |
| **Bookings** | `GET /bookings/availability` | Authenticated (`JwtAuthGuard`) | `?spaceId=&weekStart=YYYY-MM-DD` (Monday); returns non-PII slots, excludes `CANCELLED` |
| **Bookings** | `POST /bookings` | Authenticated (`JwtAuthGuard`) | Creates booking inside `Serializable` transaction (`409` on overlap) |
| **Bookings** | `GET /bookings`, `PATCH /bookings/:id/status` | `LIBRARIAN` (`JwtAuthGuard` + `RolesGuard`) | List all bookings; transition to `CONFIRMED` or `CANCELLED` |

---

## Security & Validation Features

- **Password & Token Security:** `bcrypt` salted password hashing, signed JWT verification (`JwtStrategy` rejects missing `sub`/`email`/`role` claims, invalid signatures, or expired tokens), and non-privileged `PATRON` default registration.
- **Role-Based Access Control (`JwtAuthGuard` + `RolesGuard`):** Public catalog reads (`GET /genres`, `GET /genres/:id`, `GET /books`, `GET /books/:id`) require no authentication, whereas write operations on genres and books (`POST`, `PATCH`, `DELETE`) along with librarian borrow-request and booking administration routes enforce `@Roles(Role.LIBRARIAN)`—returning `HTTP 401` for unauthenticated requests and `HTTP 403` for authenticated `PATRON` requests.
- **Request Validation:** Global `ValidationPipe({ whitelist: true })` strips undeclared request body properties across all controllers.
- **Environment-Driven CORS:** `cors.config.ts` validates comma-separated `CORS_ORIGIN` values, handles preflight `OPTIONS` requests, and blocks wildcard/unconfigured origins in production.
- **Concurrency & Transient Fault Handling:** `BookingsService.create()` executes inside a `Prisma.TransactionIsolationLevel.Serializable` transaction (`maxWait: 10000`, `timeout: 20000`) to catch overlapping bookings and `P2034`/`40001` serialization conflicts (`409 Conflict`). Global `PrismaExceptionFilter` maps transient Neon connectivity failures (`P1001`, `P1002`, `P1008`, `P1017`, `P2024`, `P2028`, `PrismaClientInitializationError`) to retryable `HTTP 503` without logging secrets, query strings, or PII.
- **Same-Origin Production API Proxy & Browser Security Headers:** [client/vercel.json](./client/vercel.json) proxies `/api/:path*` to the Render backend (`https://library-management-system-x3wf.onrender.com/:path*`) ahead of the SPA catch-all rewrite so production frontend requests (including `/login` and `/register`) stay same-origin when `VITE_API_URL=/api`, and sets strict `Content-Security-Policy` (no `unsafe-inline`, `unsafe-eval`, or wildcards), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`. The Express backend disables `X-Powered-By` via [api/src/app.config.ts](./api/src/app.config.ts).
- **SPA Routing & Guardrails:** `ProtectedRoute` and `AdminRoute` enforce client navigation redirects while authoritative authorization stays in NestJS guards. Post-login redirect targets are validated to allow only safe internal paths starting with a single `/` (rejecting `//` protocol-relative and external URLs).

---

## Verification & Testing Summary

Verification combines automated test suites (using mocked dependencies where noted) with live Neon PostgreSQL and Chrome browser checks:

| Check | Scope / Environment | Latest Result |
| :--- | :--- | :--- |
| **Frontend Automated Tests (`client`)** | Vitest + React Testing Library (`AuthContext`, `ProtectedRoute`/`AdminRoute`, `ReadingListContext`, `WeeklyBookingCalendar`, `SpaceBookingPage`, `AdminBookingsPage`, `AdminBorrowRequestsPage`, `MyActivityPage`, `SecurityHardening`; mocked `fetch` & `localStorage`) | **9/9 files, 35/35 tests passing** (`0` failed, `0` skipped) |
| **Frontend Production Build (`client`)** | `vite build` | **PASS** (`41` modules transformed) |
| **Backend Typecheck & Lint (`api`)** | `npx tsc --noEmit` & `npm run lint` (`oxlint`) | **PASS** (`0` TS errors; `0` lint warnings/errors across `57` files) |
| **Backend Unit Tests (`api`)** | Jest mocked dependencies (Auth/JWT, Genres, Books, BorrowRequests, FineCalculator, Bookings, PrismaExceptionFilter) | **13/13 suites, 81/81 tests passing** |
| **Backend E2E Tests (`api`)** | Supertest + NestJS app with **mocked `PrismaService`** (`app`, `assignment2`, `assignment5`) | **3/3 suites, 13/13 tests passing** |
| **Backend Production Build (`api`)** | `prisma generate && nest build` | **PASS** |
| **Live Neon API & Chrome Browser Checks (Phase 3)** | Live NestJS API + Neon `library_db` + Chrome DevTools verification (calendar navigation, slot selection, overlap `409`, librarian confirm/cancel, `PATRON` restriction, baseline cleanup) | **PASS** (completed in Phase 3 prior to Phase 4 test additions) |
| **Genuine PostgreSQL Serialization Concurrency** | Concurrent multi-connection writes against a real PostgreSQL instance | **NOT TESTED** — unit tests verify `Promise.all` + `P2034`/`40001` handling with mocked `$transaction`, not live PostgreSQL serialization locks |

---

## Deployment Status & Live URLs

| Service | Platform | URL | Status |
| :--- | :--- | :--- | :--- |
| **Database** | Neon PostgreSQL (`library_db`) | Managed Neon project (credentials kept private) | Migrated & seeded |
| **Backend API** | Render | `https://library-management-system-x3wf.onrender.com` | Deployed (`start:prod`, `X-Powered-By` disabled) |
| **Frontend SPA** | Vercel | `https://library-management-system-six-tau.vercel.app` | Deployed (same-origin `/api` proxy & security headers ready; **Google Safe Browsing review pending**) |

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the complete deployment runbook, Vercel `VITE_API_URL=/api` configuration, and post-deployment smoke tests.

---

## Screenshots

Screenshots have not yet been captured and committed to the repository. Planned visuals before final submission:

- `[Pending]` **Catalog & Debounced Search (`/`):** Genre filter, search bar, and paginated book grid.
- `[Pending]` **Reading List & Borrow Request Submission (`/reading-list`):** Persistent list and multi-book borrow submission.
- `[Pending]` **Weekly Study-Space Calendar (`/space-booking`):** Monday–Sunday hourly slots (`08:00`–`20:00`), occupied slot states, and pre-filled booking form.
- `[Pending]` **My Activity (`/my-activity`):** Live patron borrow-request and space-booking status tracking.
- `[Pending]` **Librarian Borrow Requests & Bookings (`/admin/borrow-requests`, `/admin/bookings`):** Status transitions, overdue fine display, and confirm/cancel booking controls.

---

## Related Documentation

- [DEPLOYMENT.md](./DEPLOYMENT.md) — Step-by-step Neon, backend, frontend deployment guide and smoke tests.
- [CONTRIBUTIONS.md](./CONTRIBUTIONS.md) — Individual contributor summary and commit milestones.
- [docs/postman_collection.json](./docs/postman_collection.json) — Postman Collection v2.1 for all API endpoints.
