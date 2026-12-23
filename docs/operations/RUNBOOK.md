# Operational runbook

## Local setup

```bash
npm install --prefix apps/api
npm install --prefix apps/web
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Edit the `.env` files before starting.

## Start the project

Full stack:

```bash
npm run docker:up
npm run docker:logs
```

API only:

```bash
npm run api:dev
```

Frontend only:

```bash
npm --prefix apps/web run dev
```

Stop the stack:

```bash
npm run docker:down
```

## Run tests

API unit tests:

```bash
npm run test:unit
```

API integration tests:

```bash
npm run test:integration
```

API end-to-end tests:

```bash
npm run test:e2e
```

All API tests with coverage:

```bash
npm run test:coverage
```

Frontend lint and typecheck:

```bash
npm --prefix apps/web run lint
npm --prefix apps/web run typecheck
```

## Run migrations

Check migration status:

```bash
cd apps/api
DATABASE_URL="postgresql://..." DIRECT_URL="postgresql://..." npx prisma migrate status
```

Apply migrations:

```bash
cd apps/api
DATABASE_URL="postgresql://..." DIRECT_URL="postgresql://..." npx prisma migrate deploy
```

Generate Prisma client:

```bash
cd apps/api
npx prisma generate
```

## Run seed scripts

```bash
cd apps/api
npm run db:seed
```

## Build production artifacts

Backend Docker image:

```bash
docker build -t cruor-api:local apps/api
```

Frontend production build:

```bash
npm --prefix apps/web run build
```

## Inspect logs

Docker logs:

```bash
npm run docker:logs
```

Render logs: open the Render service and view the deploy or runtime logs.

Vercel logs:

```bash
vercel logs
```

## Execute load tests

Smoke test:

```bash
npm run test:load:smoke
```

Load test:

```bash
npm run test:load:load
```

Stress test:

```bash
npm run test:load:stress
```

Soak test:

```bash
npm run test:load:soak
```

Load tests need a running API and stable database.

## Deploy

Push to `main` after CI passes. The production deployment workflow then:

1. Waits for successful CI.
2. Deploys the tested commit to Render.
3. Waits for the Render deploy to become live.
4. Checks backend health and database readiness.
5. Builds and deploys the frontend to Vercel.

Manual deployment commands are documented in `docs/operations/CI_CD.md`.

## Recovery

See `docs/operations/RECOVERY.md` for failed deployments, failed migrations, database restore, rollback, secret rotation, and dependency failure recovery.
