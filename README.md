# Cruor

Cruor is a blood donation and hospital coordination platform. It connects donors and hospitals for appointments, campaigns, donation records, blood inventory, and inter-hospital blood requests and transfers.

## What it does

- Donors register, update their profile, check eligibility, book appointments, join campaigns, and view donation history.
- Hospitals manage appointments, campaigns, blood inventory, blood requests, offers, and transfers.
- A completed donation creates blood units and updates hospital inventory.
- A blood request can receive offers from other hospitals and end in a completed transfer.

## Tech stack

- Backend: Node 22, Express 5, PostgreSQL, Prisma 7, Redis and BullMQ, Pino, Prometheus.
- Frontend: Next.js, React, TypeScript.
- Infrastructure: Docker Compose, GitHub Actions, Render, Vercel, Neon.

## Quick start

```bash
npm install --prefix apps/api
npm install --prefix apps/web
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
npm run docker:up
npm run api:dev
```

Open the API at `http://localhost:4000/api/v1/health` and the frontend at `http://localhost:3002`.

## Project structure

- `apps/api`: backend API, Prisma schema, migrations, and tests.
- `apps/web`: Next.js frontend.
- `docker`: per-service Compose files.
- `docs`: technical, version, and operations documentation.
- `test`: unit, integration, end-to-end, and load tests.

## Documentation

- [Documentation index](docs/README.md)
- [Technical documentation](docs/architecture/TECHNICAL.md)
- [Version 1](docs/version-1/README.md)
- [Version 2](docs/version-2/README.md)
- [Deployment](docs/operations/DEPLOYMENT.md)
- [CI/CD](docs/operations/CI_CD.md)
- [Database migrations](docs/operations/DATABASE_MIGRATIONS.md)
- [Recovery](docs/operations/RECOVERY.md)
- [Operational runbook](docs/operations/RUNBOOK.md)

## Tests

```bash
npm test
npm run test:integration
npm run test:e2e
```

## Deployment

Backend deploys to Render. Frontend deploys to Vercel. Database runs on Neon. CI and production deployment workflows are in `.github/workflows`.
