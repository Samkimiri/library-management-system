# Library Management System API

NestJS + TypeScript + Prisma ORM (`6.19.3`) backend service for the Library Management System.

See the root [README.md](../README.md) for the complete repository overview and architecture notes.

## Prerequisites & Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env` from `.env.example` and configure a PostgreSQL (Neon) `DATABASE_URL`:

   ```bash
   cp .env.example .env
   ```

   For Neon PostgreSQL, point `DATABASE_URL` to a dedicated Library database/branch or isolated schema (e.g., `?sslmode=require&schema=library`), prefer the direct (unpooled) host for Prisma migrations, and include `connect_timeout=30` to handle Neon compute wake-up latency.

## Database & Prisma Commands

```bash
# Validate Prisma schema
npx prisma validate

# Generate Prisma Client
npx prisma generate

# Apply migrations to the configured database
npx prisma migrate deploy

# Seed 5 genres and 16 books (idempotent upserts)
npx prisma db seed
```

## NestJS Integration

- `src/prisma/prisma.service.ts`: `PrismaService` extends `PrismaClient` and manages `$connect()` / `$disconnect()` via `OnModuleInit` and `OnModuleDestroy`.
- `src/prisma/prisma.module.ts`: Global module exporting `PrismaService`.
- `src/app.module.ts`: Registers `PrismaModule` alongside `ObserveModule`.

## Build, Lint, Run & Test

```bash
# Compile NestJS project
npm run build

# Run linter
npm run lint

# Format source and test files
npm run format

# Run unit tests
npm test

# Run e2e tests
npm run test:e2e

# Run the server
npm run start
npm run start:dev
npm run start:prod
```

## Schema Decisions

Key decisions in `prisma/schema.prisma` and `prisma.config.ts` (detailed further in [../README.md#schema-decisions](../README.md#schema-decisions)):

- **`cuid()` Primary Keys:** `User`, `Genre`, and `Book` use `String @id @default(cuid())` for collision-resistant, URL-safe IDs.
- **`Role` Enum:** Defines `PATRON` and `LIBRARIAN`, with `User.role` defaulting to `PATRON`.
- **Required `Book` → `Genre` Foreign Key:** `Book.genreId` is non-nullable and uses `onDelete: Restrict` so every book belongs to a genre and genres with existing books cannot be deleted accidentally.
- **Unique Constraints:** `User.email`, `Genre.name`, and `Book.isbn` are unique, preventing duplicate records and enabling idempotent `upsert` seeding in `prisma/seed.ts`.
- **Optional Fields & Timestamps:** `Genre.description`, `Book.description`, and `Book.publishedYear` are optional; all models track `createdAt` and `updatedAt`.
- **Prisma Configuration:** `prisma.config.ts` configures `engine: "classic"`, `migrations.path: "prisma/migrations"`, `migrations.seed: "npx ts-node prisma/seed.ts"`, and `datasource.url: env("DATABASE_URL")`.
