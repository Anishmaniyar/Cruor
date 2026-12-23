# Deployment

## Backend on Render

- Build with `apps/api` as the root directory and `apps/api/Dockerfile` as the Dockerfile.
- The final image uses `node:22-alpine`, runs as the non-root `node` user, and contains runtime dependencies only.
- The container runs `prisma migrate deploy` first. Then it replaces the shell with `node src/server.js`, so Render's stop signal reaches the server.
- Set these values in the Render dashboard, not in the image:
  - `DATABASE_URL`: Neon pooled connection string, used by the API.
  - `DIRECT_URL`: Neon direct connection string, used by migrations.
  - `DATABASE_ADAPTER=neon`.
  - `ACCESS_TOKEN_SECRET`: at least 32 random characters.
  - `REFRESH_TOKEN_SECRET`: at least 32 random characters, different from the access secret.
  - `CORS_ORIGINS`: the exact Vercel frontend origin, for example `https://your-app.vercel.app`.
  - `NODE_ENV=production`.
  - `COOKIE_SECURE=true` (production already forces secure cookies).
  - Optional: `REDIS_ENABLED=true` and `REDIS_HOST` / `REDIS_PORT` when a Redis service exists.
- Use `/api/v1/health` for liveness and `/api/v1/health/ready` for readiness. Readiness checks the database.
- If a required value is missing, the process exits at boot with the field name. It does not start with a weak secret.

Do not add `DATABASE_URL`, `DIRECT_URL`, or secrets with `ENV` in the Dockerfile. The runtime supplies them.

## Frontend on Vercel

Set `NEXT_PUBLIC_API_URL` to the Render API origin, with no trailing slash and no `/api/v1`. This value is public. Do not put secrets in any `NEXT_PUBLIC_*` variable.

## Local Docker Compose

```sh
docker compose up -d --build
```

- API: http://localhost:4000
- Web: http://localhost:3002
- Postgres: localhost:5432
- Redis: localhost:6379

The Compose API uses the `development` Docker stage. It includes dev tools, mounts the source for reload, and overrides the Neon values with the local `db` and `redis` services. The production stage stays free of dev dependencies.

Local Compose sets `DATABASE_ADAPTER=pg`. Render with Neon uses `neon`.

## Checks for this phase

- Production image builds.
- `npx prisma generate` succeeds in the image.
- The image starts against a reachable Postgres, applies migrations, and serves health and readiness.
- SIGTERM produces a clean exit code 0.
- The image has no `vitest`, `supertest`, `tsx`, or `pino-pretty`.
- The image has no `.env` file.
- `npm ci --omit=dev` uses `apps/api/package-lock.json`.
- `.dockerignore` keeps `.env`, `node_modules`, tests, and logs out of the image.

The Neon connection itself was not tested. The local container could not reach the Neon host, as you noted. Check the Neon host, pooled URL, and Render network access separately.
