# Cruor

Blood donation and hospital coordination API: donors, appointments, campaigns, donations, blood-unit inventory, and inter-hospital requests.

> **V1 — functional modular monolith, not production-hardened.** Full scope and trade-offs live in [`docs/version-1`](docs/version-1/what-we-built.md).

## Stack

Node 20 · Express 5 · PostgreSQL 15 · Prisma 7 · Redis/BullMQ · Prometheus · Grafana

## Run locally

```bash
npm install --prefix apps/api
# configure apps/api/.env (DATABASE_URL, DIRECT_URL, POSTGRES_PASSWORD,
# ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET)
npm run api:dev
```

Full stack from the repo root:

```bash
npm run docker:up       # API + Postgres + Redis + Prometheus + Grafana
npm run docker:logs
npm run docker:down
```

All commands are defined in the root [`package.json`](package.json); each container has its own file under [`docker/`](docker/).

## Layout

- `apps/api` — backend (route → controller → service → repository)
- `apps/web` — frontend
- `docker/` — per-service compose files, combined by the root `docker-compose.yml`
- `test/` — unit, integration, and load-testing suites
- `docs/version-1` — shipped scope and engineering decisions; `docs/version-2` — next version (empty)

## Tests

`npm test`, `npm run test:unit`, `npm run test:integration` delegate to Vitest in `apps/api`. Load tests run from `test/load-testing`.

## Docs

- [What we built in V1](docs/version-1/what-we-built.md)
- [Engineering decisions](docs/version-1/engineering-decisions.md)

## Known gaps

Docker build still needs its Prisma step fixed; notification providers, scheduled jobs, and load tests are stubs. See the V1 docs for the full list.
