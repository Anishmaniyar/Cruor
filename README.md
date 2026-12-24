<div align="center">

# Cruor

**Donors book appointments and join campaigns → hospitals manage inventory, requests, and transfers → blood reaches patients faster.**

[https://cruor-api.onrender.com](https://cruor-api.onrender.com) · [https://cruor-drop.vercel.app](https://cruor-drop.vercel.app)

![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-316192?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Prometheus](https://img.shields.io/badge/Prometheus-E6522C?logo=prometheus&logoColor=white)
![Grafana](https://img.shields.io/badge/Grafana-F46800?logo=grafana&logoColor=white)
![Loki](https://img.shields.io/badge/Loki-F46800?logo=grafana-loki&logoColor=white)
![Alloy](https://img.shields.io/badge/Alloy-F46800?logo=grafana&logoColor=white)

</div>

---

## Product snapshots

Donor dashboard overview  
![Donor dashboard overview](docs/demo/01-dashboard.png)

Appointment booking  
![Appointment booking](docs/demo/02-appointment.png)

Campaigns & drives  
![Campaigns & drives](docs/demo/03-campaign.png)

Hospital blood inventory  
![Hospital blood inventory](docs/demo/04-inventory.png)

_Capture screenshots at: donor dashboard (`/dashboard`), appointment booking (`/appointment`), campaigns list (`/campaign`), hospital inventory (`/hospital/inventory`)._

---

## What is Cruor?

Cruor is a blood donation and hospital coordination platform. It connects donors and hospitals for appointments, campaigns, donation records, blood inventory, and inter-hospital blood requests and transfers.

Donors register, check eligibility, book appointments, join campaigns, and view their donation history. Hospitals manage appointments, campaigns, blood inventory, blood requests, offers from other hospitals, and blood transfers. A completed donation creates blood units and updates hospital inventory. A blood request can receive offers from other hospitals and end in a completed transfer.

---

## Features

- Donor registration, login, profile management, and password change
- Hospital registration, login, and account management
- Appointment booking, confirmation, cancellation, and completion
- Campaign creation, registration, and completion
- Donation recording linked to appointments and campaign registrations
- Blood inventory management with blood group, expiry, and status tracking
- Blood requests between hospitals with offer/accept/reject workflow
- Inter-hospital blood transfers with state transitions (pending → dispatched → received → completed)
- Eligibility screening with donation interval rules
- Role-based access control (donor vs hospital)
- Pino structured logging with sensitive data redaction
- Prometheus metrics endpoint at `/metrics`
- Grafana, Loki, and Alloy for observability
- Docker Compose for local development
- GitHub Actions CI/CD with production deployment to Render and Vercel

---

## How it works

```mermaid
flowchart TD
    A[Donor registers] --> B[Donor checks eligibility]
    B --> C[Donor books appointment]
    C --> D[Hospital confirms appointment]
    D --> E[Donation completed]
    E --> F[Blood unit created in inventory]
    F --> G[Hospital creates blood request]
    G --> H[Other hospitals send offers]
    H --> I[Requesting hospital selects offer]
    I --> J[Blood transfer dispatched]
    J --> K[Transfer received & completed]
    
    subgraph Donor flow
    A
    B
    C
    E
    end
    
    subgraph Hospital flow
    D
    F
    G
    H
    I
    J
    K
    end
```

Donors register and check eligibility before booking an appointment at a hospital. Once the hospital confirms the appointment and the donation is completed, a blood unit is created in the hospital's inventory. Hospitals can create blood requests for blood groups they need; other hospitals respond with offers. When an offer is accepted, a blood transfer is created and tracked through dispatch, receipt, and completion.

---

## Tech stack

| Layer | Technology | Why it's used |
|-------|-----------|---------------|
| Backend runtime | Node.js 22 | Server runtime |
| Backend framework | Express 5 | REST API |
| Database | PostgreSQL | Relational data store |
| Database provider | Neon | Serverless PostgreSQL hosting |
| ORM | Prisma 7 | Type-safe database access |
| Authentication | bcrypt + JWT | Password hashing and stateless sessions |
| Queue | BullMQ + Redis | Background job processing |
| Logging | Pino + pino-pretty | Structured JSON logs |
| Metrics | prom-client | Prometheus-compatible metrics |
| Frontend framework | Next.js 16 | React frontend |
| Styling | Tailwind CSS | Utility-first CSS |
| Forms | React Hook Form + Zod | Form validation |
| Observability | Prometheus, Grafana, Loki, Alloy | Metrics, dashboards, logs, log collection |
| Container orchestration | Docker Compose | Local development environment |
| CI/CD | GitHub Actions | Automated testing and deployment |
| Hosting (backend) | Render | Backend hosting |
| Hosting (frontend) | Vercel | Frontend hosting |

---

## Architecture

```
cruor/
├── apps/
│   ├── api/              # Backend API (Node.js, Express, Prisma)
│   │   ├── prisma/       # Prisma schema, migrations, seed
│   │   ├── src/          # Source code
│   │   │   ├── config/   # Environment validation (Zod)
│   │   │   ├── db.js     # Prisma client instance
│   │   │   ├── middleware/ # Auth, CSRF, rate limiting, error handling
│   │   │   ├── modules/  # Domain modules (auth, appointments, campaigns, etc.)
│   │   │   ├── docs/     # OpenAPI spec
│   │   │   └── server.js # Entry point
│   │   └── scripts/      # Weekly demo activity generator
│   └── web/              # Frontend (Next.js, React, TypeScript)
│       ├── src/
│       │   ├── app/      # Next.js App Router pages
│       │   ├── components/ # React components
│       │   ├── lib/      # Utilities (Axios instance)
│       │   └── ...
├── docker/               # Per-service Docker Compose files
├── docker-compose.yml    # Multi-service orchestration
├── test/                 # Load tests (k6)
├── swagger/              # OpenAPI spec generation
├── docs/                 # Technical and operations documentation
└── .github/workflows/    # CI/CD pipelines
```

---

## Getting started

### Prerequisites

- Node.js 22 or higher
- Docker and Docker Compose (for local full-stack)
- npm

### Install

```bash
# Install API dependencies
npm install --prefix apps/api

# Install frontend dependencies
npm install --prefix apps/web
```

### Environment setup

Copy the example files and fill in your values:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

**API** (`apps/api/.env`): Set `DATABASE_URL`, `DIRECT_URL`, `DATABASE_ADAPTER`, `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `CORS_ORIGINS`, and other variables. See the environment variables table below.

**Frontend** (`apps/web/.env.local`): Set `NEXT_PUBLIC_API_URL` to your API origin (no trailing slash, no `/api/v1`).

### Run locally

```bash
# Start all services (API, web, Postgres, Redis, Prometheus, Grafana, Loki, Alloy)
npm run docker:up

# View logs
npm run docker:logs

# Stop all services
npm run docker:down
```

The API listens on `http://localhost:4000` and the frontend on `http://localhost:3002` by default.

### Run API in development mode (without Docker)

```bash
cd apps/api
npm run dev
```

### Run frontend in development mode

```bash
cd apps/web
npm run dev
```

### Database commands

```bash
cd apps/api

# Generate Prisma client
npm run db:gen

# Push schema to database
npm run db:push

# Seed initial demo data (production opt-in required)
npm run db:seed

# Generate weekly demo activity
npm run db:seed:weekly
```

### Run tests

```bash
# Unit tests
npm run test:unit

# Integration tests
npm run test:integration

# End-to-end tests
npm run test:e2e

# Coverage
npm run test:coverage
```

### Load tests

```bash
# Smoke test
npm run test:load:smoke

# Load test
npm run test:load:load

# Stress test
npm run test:load:stress

# Soak test
npm run test:load:soak
```

---

## Environment variables

### Backend (`apps/api/.env`)

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Neon PostgreSQL pooled connection string (used by the API at runtime) |
| `DIRECT_URL` | Neon PostgreSQL direct connection string (used by Prisma migrations) |
| `DATABASE_ADAPTER` | Database adapter: `neon` or `pg` |
| `PORT` | Server port (default: `4000`) |
| `NODE_ENV` | Environment: `development`, `test`, or `production` |
| `LOG_LEVEL` | Pino log level |
| `ACCESS_TOKEN_SECRET` | JWT access token secret (32+ characters) |
| `REFRESH_TOKEN_SECRET` | JWT refresh token secret (32+ characters, different from access secret) |
| `ACCESS_TOKEN_EXPIRES_IN` | Access token expiry (default: `15m`) |
| `REFRESH_TOKEN_EXPIRES_IN` | Refresh token expiry (default: `7d`) |
| `COOKIE_SECURE` | Secure cookies in production (`true`/`false`) |
| `CORS_ORIGINS` | Comma-separated allowed CORS origins (do not use `*`) |
| `REDIS_ENABLED` | Enable Redis (`true`/`false`) |
| `REDIS_HOST` | Redis host |
| `REDIS_PORT` | Redis port |

### Frontend (`apps/web/.env.local`)

| Variable | Purpose |
|----------|---------|
| `NEXT_PUBLIC_API_URL` | API origin for the frontend (no trailing slash, no `/api/v1`) |

Never commit real `.env` files. They are git-ignored. Use `.env.example` files as templates.

---

## Roadmap

- Persist notification delivery (currently queued but Redis-dependent)
- Expand blood unit component types beyond Whole Blood/Plasma/Platelets
- Add donor eligibility reminder notifications
- Add campaign cancellation and waitlist approval flows
- Add more granular hospital role permissions

## Contributing

1. Fork the repository
2. Create a feature branch from `main`
3. Make your changes
4. Run lint and tests: `npm run lint` and `npm run test:unit`
5. Open a pull request

## Author

Anishmaniyar

## License

ISC

---

## TODO

- Verify the live URLs (`https://cruor-api.onrender.com` and `https://cruor-drop.vercel.app`) are still active
- Confirm the exact Next.js app route paths match the component screenshots (e.g., `/hospital/dashboard`, `/hospital/inventory`, `/hospital/requests`)
- Verify the Prisma schema enum values for appointment status, campaign status, donation status, blood unit status, blood request status, blood transfer status if they differ from those observed in route handlers
- Confirm whether `@prisma/adapter-neon` or `@prisma/adapter-pg` is used in production (DATABASE_ADAPTER defaults to `neon`)
- Verify the exact health endpoint path used by Prometheus scrape config (`/metrics`)
