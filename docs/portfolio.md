# Cruor Portfolio

Cruor is a blood donation and hospital coordination platform. It connects donors and hospitals through appointments, campaigns, donation records, blood inventory, and inter-hospital blood requests and transfers.

This file collects the evidence and engineering decisions behind the project.

## Problem

Blood donation work was tracked in separate places. Donors, appointments, campaigns, donations, and blood inventory were not connected. A blood unit could not be traced back to the donor and event that produced it. Hospitals also had no clear way to request, offer, and transfer blood units between each other.

## Solution

Cruor puts the full blood donation lifecycle into one API and one PostgreSQL database. Donors can register, update their profile, check eligibility, book appointments, join campaigns, and view donation history. Hospitals can manage appointments, campaigns, inventory, blood requests, offers, and transfers. A completed donation creates a blood unit. A blood request can receive offers from other hospitals and end in a completed transfer.

## Architecture

```mermaid
flowchart LR
  Browser[Browser] --> Frontend[Next.js frontend on Vercel]
  Frontend --> API[Express API on Render]
  API --> Database[PostgreSQL on Neon]
  API --> Redis[Redis and BullMQ, optional]
  API --> Metrics[Prometheus and Grafana]
```

The backend uses this flow:

```text
route -> controller -> service -> repository -> Prisma -> PostgreSQL
```

Controllers parse requests. Services hold business rules and ownership checks. Repositories isolate database access.

## Database

Cruor uses PostgreSQL as the system of record. Prisma manages the schema and migrations.

Key relationships:

- A user can have many appointments, campaign registrations, donations, blood units, and notifications.
- A hospital can have many appointments, campaigns, donations, blood units, blood requests, and transfers.
- A campaign can have many registrations.
- A campaign registration or appointment can produce a donation.
- A donation creates one or more blood units.
- A blood request can receive many offers.
- A selected offer creates a transfer.
- A transfer moves blood units from one hospital to another.

See `docs/architecture/TECHNICAL.md` for the full ER diagram.

## Backend

The backend is a modular monolith. Each module contains routes, controllers, services, repositories, and validators.

Main modules:

- Auth
- Users
- Hospital
- Appointments
- Campaigns
- Donations
- Blood units
- Blood requests
- Blood transfers
- Eligibility
- Notifications
- Dashboard

Important backend controls:

- Zod validation at the request boundary.
- `AppError`, `asyncHandler`, and one central error handler.
- Separate donor and hospital authentication.
- Access tokens and rotating refresh tokens.
- Ownership checks in the service layer.
- Transactions for donation, inventory, and transfer operations.
- Idempotency keys for retried writes.
- Conditional updates and row locks during allocation.
- Explicit state machines for units, transfers, and appointments.

## Authentication

- Donors register with `POST /api/v1/auth/register`.
- Hospitals register with `POST /api/v1/auth/hospital-register`.
- Login returns an access token and a refresh token.
- The frontend sends the access token as `Authorization: Bearer <token>`.
- The backend reloads the actor from the database on each request.
- Refresh uses `POST /api/v1/auth/refresh`.
- Logout revokes the refresh token.

Donor and hospital authentication are separate. Roles and ownership are checked in the service layer.

## Transactions

- Recording a donation writes the donation, its blood unit, and the source appointment or registration update in one transaction.
- Selecting a blood request offer reserves units, declines other offers, and creates the transfer in one flow.
- Duplicate units are checked inside the transaction.
- The same unit cannot be reserved twice because of conditional updates and row locks.

## Concurrency

The project includes tests for allocation and booking rules. These tests check that invalid state changes are rejected.

Measured concurrency evidence to collect:

- Concurrent appointment booking results.
- Concurrent blood request offer selection results.
- Concurrent inventory allocation results.

## Testing

Automated tests include:

- Unit tests for rules, validators, and transitions.
- Integration tests with a real PostgreSQL database.
- End-to-end tests for donor, campaign, request, offer, and transfer workflows.
- k6 load tests.

Latest local result:

- End-to-end API tests: 3 of 3 passed.

Test safety:

- Tests use `NODE_ENV=test`.
- Tests use `TEST_DATABASE_URL`.
- The test database name must contain `test`.
- The helper rejects a Neon host or a database name without `test`.

## Performance

Measured k6 results from local testing:

- Smoke test: 40 requests, 0% failure, p95 5.94 ms.
- Load test: 410 requests, 0% failure, p95 12.5 ms.

More reports to collect:

- Stress test results.
- Soak test results.
- Production latency and throughput.

## Security

Security controls include:

- Helmet security headers.
- CSRF protection for cookie-authenticated writes.
- Rate limiting.
- JWT access and refresh tokens.
- Role-based access checks.
- Ownership checks in services.
- Zod validation at the request boundary.
- Redacted Pino logs.
- Production environment validation with fail-fast behavior.
- Separate test and production databases.

## Deployment

- Frontend: Vercel.
- Backend: Render.
- Database: Neon PostgreSQL.
- Local development: Docker Compose.

Production deployment uses GitHub Actions. The workflow waits for successful CI, deploys the tested commit to Render, waits for the deploy to become live, checks health and database readiness, and then deploys the frontend to Vercel.

## CI/CD

CI runs on pushes to `main`, pull requests, and manual runs. It includes:

- API lint, typecheck, and unit tests.
- API integration and end-to-end tests with PostgreSQL.
- Frontend lint, typecheck, and build.
- Docker image build.

The production deployment workflow uses the GitHub `production` environment and runs one deployment at a time.

## Observability

- Pino writes structured JSON logs.
- Each request gets a request ID in `X-Request-ID`.
- Request logs include method, path, status code, and duration.
- Secrets are redacted.
- Unhandled errors include stack traces.
- Prometheus exposes metrics at `/metrics`.
- Render captures application stdout logs.

Screenshots to collect:

- Render logs.
- Vercel deployment.
- Prometheus or Grafana dashboard.
- GitHub Actions successful pipeline.

## Engineering decisions and trade-offs

- Modular monolith over microservices: simpler transactions and deployment; scaling and isolation are deferred.
- PostgreSQL over NoSQL: the domain is relational and connected.
- Prisma 7: typed queries and versioned migrations.
- In-app notifications first: persistence and queueing are in place; email, SMS, and push providers remain stubs.
- Basic transfer flow first: scheduling, Bull Board, and stronger concurrency guarantees are deferred.
- Tests and documentation over more endpoints: the API surface is covered before adding more features.

## Technical challenges

- Keeping donation, blood unit, and source record updates atomic.
- Preventing the same unit from being reserved twice.
- Managing transfer state transitions safely.
- Keeping frontend and backend contracts aligned.
- Making local, test, and production environments behave consistently.
- Deploying a monorepo with separate frontend and backend targets.

## What I learned

- Service-layer ownership checks prevent most authorization bugs.
- Idempotency keys make retried writes safe.
- Explicit state machines make lifecycle bugs easier to find.
- Structured logs with request IDs make production issues traceable.
- CI and Docker make releases repeatable.
- Documentation is part of the product, not an afterthought.

## Final release verification

Status legend:

- Verified: checked in this project.
- Pending: still needs a live or manual check.

| Item | Status | Evidence |
|---|---|---|
| Fresh clone works | Pending | Run on a clean machine. |
| Environment setup works | Verified | `.env.example` files and setup docs exist. |
| Database migrations work on fresh test database | Verified | `prisma migrate status` reported up to date. |
| Seed process works | Pending | Run `npm run db:seed` if seed data is needed. |
| Backend starts | Verified locally | Backend lint, typecheck, and Docker checks passed. |
| Frontend starts | Verified locally | Frontend lint, typecheck, and build passed. |
| Critical donor journeys pass | Partially verified | API end-to-end tests passed; browser flow not clicked. |
| Critical hospital journeys pass | Partially verified | API end-to-end tests passed; browser flow not clicked. |
| Automated tests pass | Verified | Unit, integration, and end-to-end tests passed locally. |
| Production builds pass | Verified | Backend Docker and frontend production builds passed. |
| Docker verification passes | Verified | Production image built and ran against a test database. |
| CI/CD pipeline succeeds | Pending | Workflow syntax validated with actionlint; live GitHub run pending. |
| Production deployment succeeds | Pending | Not deployed to Render or Vercel yet. |
| Post-deployment smoke tests pass | Pending | Health and readiness checks are automated after deploy. |
| No critical or high-severity unresolved security issues | Partially verified | Web audit: 0. API audit: 7 non-critical advisories with no safe fix. |
| No critical bugs in core workflows | Partially verified | API end-to-end workflows pass. |
| No unfinished mock actions in production user journey | Verified | Removed unused mock dashboard components. |
| README and documentation are current | Verified | README, technical docs, CI/CD, migration, recovery, and runbook updated. |

## Portfolio evidence to collect

| Portfolio section | Evidence to collect |
|---|---|
| Problem | Short description of disconnected donation tracking. |
| Solution | Donor and hospital workflow summary. |
| Architecture | System architecture diagram. |
| Database | ER diagram and key relationships. |
| Backend | API design and business workflows. |
| Authentication | JWT and role-based access flow. |
| Transactions | Atomic donation and transfer operations. |
| Concurrency | Results from concurrent booking and allocation tests. |
| Testing | Unit, integration, and end-to-end test results. |
| Performance | k6 reports with measured latency and throughput. |
| Security | Authentication, authorization, and security controls. |
| Deployment | Render, Vercel, and Neon architecture. |
| CI/CD | Successful pipeline screenshots. |
| Observability | Logs, metrics, and dashboard screenshots. |
| Engineering | Important decisions and trade-offs. |
| Learning | Technical challenges and what was learned. |
