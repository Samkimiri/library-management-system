# Library Management System

Backend API for a Library Management System built with NestJS, TypeScript, Prisma ORM (`6.19.3`), and PostgreSQL (Neon).

## Technology Stack

- **Framework:** NestJS 12 (`@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`)
- **Language:** TypeScript 6
- **ORM:** Prisma ORM `6.19.3` (`prisma`, `@prisma/client`)
- **Database:** PostgreSQL (Neon)
- **Runtime:** Node.js (NestJS 12 ESM packages require Node.js 20.19+ or 22.12+)
- **Tooling:** Jest, `ts-jest`, `ts-node`, `oxlint`, Prettier

## Project Structure

```text
library-management-system/
├── README.md
└── api/
    ├── .env.example
    ├── .oxlintrc.json
    ├── .prettierrc
    ├── jest.config.ts
    ├── nest-cli.json
    ├── package.json
    ├── prisma.config.ts
    ├── tsconfig.build.json
    ├── tsconfig.json
    ├── prisma/
    │   ├── schema.prisma
    │   ├── seed.ts
    │   └── migrations/
    │       ├── migration_lock.toml
    │       └── 20261210130859_init/
    │           └── migration.sql
    ├── src/
    │   ├── app.controller.spec.ts
    │   ├── app.controller.ts
    │   ├── app.module.ts
    │   ├── app.service.ts
    │   ├── main.ts
    │   └── prisma/
    │       ├── prisma.module.ts
    │       ├── prisma.service.spec.ts
    │       └── prisma.service.ts
    └── test/
        ├── app.e2e-spec.ts
        └── jest-e2e.json
```

## Environment Setup

1. Install dependencies inside `api/`:

   ```bash
   cd api
   npm install
   ```

2. Create `api/.env` from `api/.env.example` and configure your PostgreSQL connection string:

   ```bash
   cp .env.example .env
   ```

3. Configure `DATABASE_URL` for Neon PostgreSQL:
   - **Dedicated database or schema:** Point `DATABASE_URL` to a dedicated Neon database/branch for the Library Management System, or specify an isolated PostgreSQL schema (for example, `?sslmode=require&schema=library`) so Library tables (`User`, `Genre`, `Book`, `_prisma_migrations`) do not mix with unrelated tables in `public`.
   - **Direct endpoint for migrations:** For Prisma Schema Engine commands (`prisma migrate deploy`, `prisma migrate dev`), prefer Neon's direct (unpooled) host rather than the `-pooler` endpoint.
   - **Cold-start timeout:** Include `connect_timeout=30` in `DATABASE_URL` so suspended Neon compute endpoints have time to wake up without triggering Prisma's default 5-second `P1001` timeout.

## Prisma Setup, Migrations & Seeding

All Prisma commands are run from `api/` and read configuration from `api/prisma.config.ts`:

```bash
cd api

# Validate prisma/schema.prisma
npx prisma validate

# Generate Prisma Client into node_modules/@prisma/client
npx prisma generate

# Apply existing migrations to the target database
npx prisma migrate deploy

# Run the idempotent database seed script (5 genres, 16 books)
npx prisma db seed
```

### Seed Data (`api/prisma/seed.ts`)

`prisma/seed.ts` uses `prisma.genre.upsert` (keyed on unique `name`) and `prisma.book.upsert` (keyed on unique `isbn`) to populate:

- **5 Genres:** `Fiction`, `Science Fiction`, `Non-Fiction`, `Mystery & Thriller`, and `Computer Science`
- **16 Books:** Distributed across all 5 genres with valid ISBN-13 identifiers, publication years, descriptions, and required `genreId` foreign keys

Because every record is inserted or updated via `upsert`, running `npx prisma db seed` multiple times is idempotent and does not delete existing records.

## NestJS Prisma Integration

- **`api/src/prisma/prisma.service.ts`:** `PrismaService` extends `PrismaClient` and implements NestJS `OnModuleInit` (`await this.$connect()`) and `OnModuleDestroy` (`await this.$disconnect()`).
- **`api/src/prisma/prisma.module.ts`:** `PrismaModule` is marked `@Global()` and exports `PrismaService`, making database access injectable across any feature module without re-importing `PrismaModule`.
- **`api/src/app.module.ts`:** Imports `PrismaModule` alongside `ObserveModule.forRoot(...)`.

## Build, Lint, Run & Test

Run all commands from `api/`:

```bash
# Type-check and compile to dist/
npm run build

# Run type-aware linter (oxlint)
npm run lint

# Run unit tests
npm test

# Run e2e tests
npm run test:e2e

# Start the NestJS application
npm run start
npm run start:dev
npm run start:prod
```

## Schema Decisions

The Prisma schema (`api/prisma/schema.prisma`) and configuration (`api/prisma.config.ts`) follow these design choices:

- **String `cuid()` Primary Keys:** `User`, `Genre`, and `Book` use `id String @id @default(cuid())` instead of auto-incrementing integers to provide globally unique, URL-safe identifiers without exposing sequential record counts.
- **`Role` Enum with Safe Default:** `enum Role { PATRON LIBRARIAN }` constrains user roles at both the PostgreSQL type level and the generated TypeScript `PrismaClient`, with `User.role` defaulting to `PATRON` so newly created accounts follow least privilege.
- **Required `Book`-to-`Genre` Relationship (`onDelete: Restrict`):** `Book.genreId` is a required `String` foreign key referencing `Genre.id` (`@relation(fields: [genreId], references: [id], onDelete: Restrict)`). Every book must belong to a genre, and deleting a genre that still has assigned books is blocked at the database level to preserve referential integrity.
- **Unique Natural Keys:** `User.email`, `Genre.name`, and `Book.isbn` carry `@unique` constraints (backed by unique PostgreSQL indexes). This prevents duplicate accounts, duplicate genre categories, and duplicate catalog ISBNs while allowing `prisma/seed.ts` to perform idempotent `upsert` operations.
- **Optional Descriptive Metadata:** `Genre.description`, `Book.description`, and `Book.publishedYear` are nullable (`?`) so catalog entries can be created when only core fields (`title`, `author`, `isbn`, `genreId`) are known.
- **Audit Timestamps on All Models:** Every model includes `createdAt DateTime @default(now())` and `updatedAt DateTime @updatedAt` for consistent creation and modification tracking.
- **Prisma Config (`api/prisma.config.ts`):** Uses Prisma 6's `defineConfig` with `engine: "classic"`, `schema: "prisma/schema.prisma"`, `migrations.path: "prisma/migrations"`, `migrations.seed: "npx ts-node prisma/seed.ts"`, and `datasource.url: env("DATABASE_URL")` loaded via `dotenv/config`.
