# Dependency and configuration safety

## Package manager and runtime

- Both apps use npm. `package-lock.json` is the deployment lockfile.
- The stale `pnpm-lock.yaml` files are removed. Docker runs `npm ci`, so a second lockfile would not be used.
- Node 22 or newer is required. `package.json` has `engines.node >= 22`, and the API Docker image uses `node:22-alpine`.

## Packages

Removed because nothing imported them:

- API: `generate`, `@bull-board/api`, `@bull-board/express`, `morgan`, `pino-http`, `uuid`, `ioredis`, `@types/uuid`
- Web: `shadcn`

Updated or pinned:

- API: `express 5.3.0`, `zod 4.6.7`, `ws 8.23.4`.
- API: Prisma packages are pinned to the same version, `7.10.1`.
- API: `prom-client` and `swagger-ui-express` are runtime dependencies. The production image needs them.
- Web: `axios 1.22.0`, `next 16.5.3`, `zod 4.6.7`.

After an install, run `npx prisma generate` in `apps/api`. The Docker image already does this. A stale client does not know new enum values and causes 500 errors.

## Audit result

`npm audit --omit=dev`, December 2026:

- Web: 0 vulnerabilities.
- API: 7 vulnerabilities (4 high, 3 moderate). No critical issues.

The API findings are in build and worker tooling:

- `prisma`, `@prisma/config`, `effect`, `mysql2`: schema parsing and the MySQL driver inside the Prisma CLI. This project uses PostgreSQL. The only offered fix is Prisma 8 release candidate, so do not apply it.
- `bullmq`, `cron-parser`, `semver`: denial of service in cron and version parsing. The only offered fix is the BullMQ 6 major release. Test that upgrade before you apply it.

Do not run `npm audit fix --force`. It moves to breaking pre-release versions.

## Environment

The API checks these values at boot when `NODE_ENV=production`:

- `DATABASE_URL`: PostgreSQL connection string.
- `DIRECT_URL`: PostgreSQL connection string for migrations.
- `ACCESS_TOKEN_SECRET`: at least 32 characters.
- `REFRESH_TOKEN_SECRET`: at least 32 characters.

The process exits with the list of bad values. It does not start with a missing secret.

Optional values:

- `DATABASE_ADAPTER`: `neon` (default) or `pg`.
- `CORS_ORIGINS`: comma-separated exact origins. `*` is rejected.
- `REDIS_ENABLED`: `false` by default. Set `true` to start BullMQ.
- `REDIS_HOST`, `REDIS_PORT`.
- Token lifetimes, `PORT`, `LOG_LEVEL`, `COOKIE_SECURE`.

Use `apps/api/.env.example` and `apps/web/.env.example` as templates. Real `.env` files are git-ignored.

## Test and production separation

- Tests set `NODE_ENV=test`.
- `test/helpers/setup-env.js` forces `DATABASE_URL` to `TEST_DATABASE_URL`.
- The helper rejects a Neon host or a database name without `test` in it.
- Tests truncate tables, so they must never use a production database.

## Frontend public values

The web app uses one public variable: `NEXT_PUBLIC_API_URL`. It contains the API origin, not a secret. Every `NEXT_PUBLIC_*` value goes into the browser bundle, so do not put keys or passwords there.
