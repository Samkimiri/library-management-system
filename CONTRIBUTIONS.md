# Contributions

## Project Model

**Library Management System (LibraryHub)** is an **individual full-stack capstone project** completed independently by **Sam Kimiri** (`@Samkimiri`).

No additional team members, co-authors, or peer code reviewers contributed to this repository.

---

## Individual Responsibilities

| Area | Scope of Work |
| :--- | :--- |
| **Planning & Architecture** | Structured monorepo separation (`api/` NestJS REST API, `client/` React Vite SPA, `docs/` Postman collection), defined UN SDG 4 alignment, and implemented incremental delivery across Assignments 1–5 and Capstone Phases 2–4 |
| **Database Design** | Authored Prisma schema (`Role`, `BorrowStatus`, `BookingStatus`, `User`, `Genre`, `Book`, `BorrowRequest`, `Space`, `Booking`), additive migrations, idempotent upsert seed script, and Neon pooled/direct URL separation in `prisma.config.ts` |
| **Backend API Development** | Built modular NestJS controllers, services, DTO validation (`ValidationPipe` + `class-validator`), genre/book CRUD, search/filtering/pagination, multi-book borrow request workflow, pure overdue `calculateFine()` calculator, `Serializable` space booking transactions, and `GET /bookings/availability` / `PATCH /bookings/:id/status` |
| **Authentication & Authorization** | Implemented `bcrypt` password hashing, JWT login (`PassportStrategy`), strict claim validation in `JwtStrategy`, `JwtAuthGuard`, `@Roles()` decorator, `RolesGuard`, and non-privileged `PATRON` registration enforcement |
| **Frontend Implementation** | Built responsive React 19 + Vite 8 + React Router 7 UI with `Navbar`, `SearchBar` (350ms debounce), `BookGrid`, `BookCard`, `ReadingListContext` (`useReducer` + `localStorage` persistence & guest merge), `AuthContext`, `ProtectedRoute`, `AdminRoute`, and patron/librarian management pages |
| **Weekly Booking Calendar** | Designed and implemented `WeeklyBookingCalendar.jsx` supporting Monday–Sunday views, Previous/Current/Next week navigation, `08:00`–`20:00` hourly slots, accessible keyboard controls, non-PII occupied state display, and seamless `SpaceBookingPage` / `AdminBookingsPage` integration |
| **Testing & Quality Assurance** | Built backend Jest unit suites (Auth/JWT, Genres, Books, BorrowRequests, FineCalculator, Bookings, `PrismaExceptionFilter`), Supertest E2E suites (mocked `PrismaService`), frontend Vitest + React Testing Library suites, TypeScript/oxlint checks, and live Neon + Chrome DevTools verification |
| **Deployment Preparation** | Hardened `api/src/main.ts` (`0.0.0.0`, `GET /health`), implemented strict environment-driven CORS (`cors.config.ts`), added `dotenv` runtime dependency and `>=20.19.0` Node engine constraints, configured Neon timeout parameters, and added `client/vercel.json` + `client/public/_redirects` SPA fallbacks |
| **Documentation** | Authored comprehensive root `README.md`, `DEPLOYMENT.md` production runbook, `CONTRIBUTIONS.md`, and complete Postman Collection v2.1 (`docs/postman_collection.json`) |

---

## Verified Milestone Commit History

Key commits recorded on `main`:

- `1d2286f` — *Complete Assignment 1: Prisma schema, initial migration, seed script, NestJS Prisma integration, and documentation*
- `c5d1a67` — *Complete Assignment 2: CRUD, JWT authentication and role-based authorization*
- `64795cf` / `79befeb` — *Complete Assignment 3: Library catalog and search* (`PR #1`)
- `d109109` / `8b3ec8e` — *Complete Assignment 4: Reading list, authentication and space booking* (`PR #2`)
- `3ce1c83` / `2624f0f` — *Complete Assignment 5: Borrow tracking, bookings and admin routes*
- `83f9663` — *Harden application for production deployment* (Capstone Phase 2)
- `7a00a91` — *Add visual weekly booking calendar and librarian status controls* (Capstone Phase 3)
- `25cbfba` — *Harden Neon connections and Prisma transient error handling* (Capstone Phase 3 reliability)
