# Cruor Technical Documentation

## 1. Project overview

Cruor is a blood donation and hospital coordination platform. It connects donors and hospitals through appointments, campaigns, donation records, blood inventory, and inter-hospital blood requests and transfers.

The backend is an Express 5 API with PostgreSQL and Prisma. The frontend is a Next.js application. Local development uses Docker Compose. Production uses Render for the API, Vercel for the frontend, and Neon for PostgreSQL.

## 2. Problem statement

Donor scheduling, hospital campaigns, donation records, and blood inventory were tracked separately. A blood unit could not be traced back to the donor and event that produced it. Cruor puts that lifecycle in one API with one PostgreSQL database as the source of truth.

## 3. Functional requirements

- Donor registration, login, logout, and profile management.
- Hospital registration, login, logout, and profile management.
- Donor eligibility checks and health screening.
- Appointment booking, confirmation, completion, cancellation, and no-show handling.
- Campaign creation, registration, cancellation, and donation recording.
- Donation recording from appointments and campaign registrations.
- Blood unit inventory, status changes, and expiry handling.
- Blood requests, offers, selection, and transfers between hospitals.
- In-app notifications.
- Dashboards for donors and hospitals.

## 4. Non-functional requirements

- All API routes use the `/api/v1` prefix.
- Authentication uses short-lived access tokens and rotating refresh tokens.
- Database writes that change related records use transactions.
- Requests include a request ID and are logged in structured JSON.
- Secrets are redacted from logs.
- The API fails fast if required production environment variables are missing.
- Tests use a separate database named with `test`.
- Deployments are gated by CI.

## 5. System architecture

```text
Browser
  -> Next.js frontend (Vercel)
  -> Express API (Render)
  -> PostgreSQL (Neon)
  -> Redis/BullMQ (optional, for notification jobs)
```

Local development runs the same services with Docker Compose. Prometheus scrapes `/metrics`. Grafana displays metrics.

The backend uses this flow:

```text
route -> controller -> service -> repository -> Prisma -> PostgreSQL
```

Controllers parse requests. Services hold business rules and ownership checks. Repositories isolate database access.

## 6. Database ER diagram

```mermaid
erDiagram
  User ||--o{ Appointment : books
  User ||--o{ CampaignRegistration : registers
  User ||--o{ Donation : makes
  User ||--o{ BloodUnit : donates
  User ||--o{ Notification : receives
  Hospital ||--o{ Appointment : hosts
  Hospital ||--o{ Campaign : runs
  Hospital ||--o{ Donation : records
  Hospital ||--o{ BloodUnit : stores
  Hospital ||--o{ BloodRequest : requests
  Hospital ||--o{ BloodTransfer : sends_or_receives
  Campaign ||--o{ CampaignRegistration : has
  CampaignRegistration ||--o{ Donation : produces
  Appointment ||--o{ Donation : produces
  Donation ||--o{ BloodUnit : creates
  BloodRequest ||--o{ BloodRequestResponse : receives
  BloodRequest ||--o{ BloodTransfer : creates
  BloodTransfer ||--o{ TransferBloodUnit : moves
  BloodUnit ||--o{ TransferBloodUnit : moved_in
```

Core entities:

- `User`, `Hospital`: actors.
- `Appointment`, `Campaign`, `CampaignRegistration`, `HealthScreening`: scheduling and eligibility.
- `Donation`, `BloodUnit`: donation and inventory.
- `BloodRequest`, `BloodRequestResponse`, `BloodTransfer`, `TransferBloodUnit`: allocation and transfer.
- `Notification`, `RefreshToken`, `IdempotencyKey`: support.

## 7. Backend folder structure

```text
apps/api
  prisma
    migrations
    schema.prisma
    seed.js
  src
    app.js
    server.js
    config
    db.js
    docs
    middleware
    modules
      appointments
      auth
      blood-request
      blood-transfer
      blood-units
      campaign
      dashboard
      donations
      eligibility
      hospital
      notifications
      users
    routes
    utils
    validators
```

Each module usually contains routes, controller, service, repository, and validator files.

## 8. Frontend folder structure

```text
apps/web
  src
    app
      (dashboard)
      hospital
      login
      signup
    components
      appointments
      auth
      campaigns
      dashboard
      donations
      hospital
      landing
      profile
      shared
      ui
    lib
    services
    styles
    types
```

The frontend uses service files for API calls and keeps page components in `src/app`.

## 9. API documentation

- Swagger UI: `/api/docs`
- OpenAPI JSON: `/api/openapi.json`
- Health: `/api/v1/health`
- Readiness and database check: `/api/v1/health/ready`
- Metrics: `/metrics`

All business routes are under `/api/v1`. Authentication uses `Authorization: Bearer <access-token>`.

Error responses use this shape:

```json
{
  "status": "fail",
  "message": "Error message",
  "requestId": "uuid"
}
```

## 10. Authentication flow

1. A donor registers with `POST /api/v1/auth/register`.
2. A hospital registers with `POST /api/v1/auth/hospital-register`.
3. Login returns an access token and refresh token.
4. The frontend stores the access token and sends it as a Bearer token.
5. The backend reloads the actor from the database on each request.
6. Refresh uses `POST /api/v1/auth/refresh`.
7. Logout revokes the refresh token.

Donor and hospital authentication are separate. Roles and ownership are checked in the service layer.

## 11. Donor workflow

1. Register and log in.
2. Update profile and health information.
3. Check eligibility.
4. Search hospitals.
5. Book an appointment.
6. Attend the appointment.
7. The hospital records the donation.
8. The donor sees donation history.
9. The donor can register for campaigns.

## 12. Hospital workflow

1. Register and log in.
2. View the dashboard.
3. Manage appointments.
4. Create and manage campaigns.
5. View inventory.
6. Create blood requests.
7. Accept or reject offers.
8. Select an offer and create a transfer.
9. Complete the transfer.

## 13. Donation-to-inventory workflow

1. A donor books an appointment or registers for a campaign.
2. The hospital confirms the appointment.
3. The hospital records the donation.
4. The donation, blood unit, and source update are written in one transaction.
5. The blood unit appears in hospital inventory.
6. The donor donation count and eligibility update.

## 14. Request-to-transfer workflow

1. Hospital A creates a blood request.
2. Hospital B accepts the request and offers units.
3. Hospital A reviews offers.
4. Hospital A selects one offer.
5. The system reserves the selected units and declines other offers.
6. A transfer is created.
7. Hospital B dispatches the transfer.
8. Hospital A receives it.
9. Hospital B or Hospital A completes it.
10. Final inventory and transfer history are updated.

## 15. Deployment architecture

- Frontend: Vercel.
- Backend: Render.
- Database: Neon PostgreSQL.
- Local development: Docker Compose.

Production environment variables are configured in Render and Vercel. Secrets are stored in GitHub environment secrets for CI and deployment.

## 16. CI/CD workflow

CI runs on pushes to `main`, pull requests, and manual runs. It has these jobs:

- API lint, typecheck, and unit tests.
- API integration and end-to-end tests with PostgreSQL.
- Frontend lint, typecheck, and build.
- Docker image build.

Production deployment runs only after CI succeeds on `main`. It deploys the exact tested commit to Render, waits for the deploy to become live, checks health and database connectivity, and then deploys the frontend to Vercel.

See `docs/operations/CI_CD.md`.

## 17. Environment variables

Backend required in production:

- `DATABASE_URL`
- `DIRECT_URL`
- `ACCESS_TOKEN_SECRET`
- `REFRESH_TOKEN_SECRET`

Backend optional:

- `DATABASE_ADAPTER`
- `CORS_ORIGINS`
- `REDIS_ENABLED`
- `REDIS_HOST`
- `REDIS_PORT`
- `LOG_LEVEL`
- `PORT`

Frontend required:

- `NEXT_PUBLIC_API_URL`

Deployment variables:

- `RENDER_API_KEY`
- `RENDER_SERVICE_ID`
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`
- `BACKEND_URL`

Use `apps/api/.env.example` and `apps/web/.env.example` as templates.

## 18. Database migration procedure

- Migrations are in `apps/api/prisma/migrations`.
- All migrations are committed to Git.
- Production uses `prisma migrate deploy`.
- CI runs `prisma migrate deploy` against the test database.
- Check status with `npx prisma migrate status`.
- Do not edit a migration that already ran in production. Add a new migration instead.
- Use expand and contract changes for backward compatibility.
- Review destructive changes carefully.

See `docs/operations/DATABASE_MIGRATIONS.md` and `docs/operations/RECOVERY.md`.

## 19. Testing strategy

- Unit tests: fast tests for rules, validators, and transitions.
- Integration tests: API routes with a real PostgreSQL database.
- End-to-end tests: complete donor, campaign, request, offer, and transfer workflows.
- Load tests: k6 smoke, load, stress, and soak tests.

Tests use `NODE_ENV=test` and `TEST_DATABASE_URL`. The test database name must contain `test`.

## 20. Monitoring and logging

- Pino writes structured JSON logs.
- Each request gets a request ID in `X-Request-ID`.
- Request logs include method, path, status code, and duration.
- Secrets are redacted.
- Unhandled errors include stack traces.
- Prometheus exposes metrics at `/metrics`.
- Render captures application stdout logs.

## 21. Known limitations

- Notification delivery providers are stubs.
- Redis is disabled by default.
- Some older placeholder pages and direct transfer creation paths need cleanup.
- Forgot password is not implemented.
- Full browser end-to-end tests are not automated.
- Automated test coverage does not cover every frontend interaction.
- Production Render, Vercel, and Neon configuration must be verified by the owner.
