# Cruor Technical Decisions

This document records the main technical decisions in Cruor. Each decision states the problem, the options considered, the decision, the reason, and the trade-off.

Cruor is a blood donation and hospital coordination platform. It connects donors and hospitals through appointments, campaigns, donation records, blood inventory, and inter-hospital blood requests and transfers.

## 1. Architecture: modular monolith

### Problem

The first release needed donor scheduling, campaigns, donations, inventory, and hospital coordination. The domain is connected. A donation creates a blood unit. A blood request creates a transfer. Splitting these into services too early would make transactions and ownership checks harder.

### Options considered

- Microservices for each domain.
- A modular monolith with one deployable API.

### Decision

Use a modular monolith with route, controller, service, and repository layers.

### Reason

One deployable unit keeps transactions simple. Ownership checks live in the service layer. The codebase still has clear module boundaries, so a future split remains possible.

### Trade-off

The monolith is simpler to deploy, but it does not isolate failures or scale parts independently.

## 2. Runtime: Node.js and Express

### Problem

The backend needed an HTTP API with middleware, validation, authentication, and database access.

### Options considered

- Node.js with Express.
- A different runtime or framework.

### Decision

Use Node.js and Express 5.

### Reason

The project already uses JavaScript across the stack. Express has a large ecosystem and a simple middleware model. The team can move quickly with it.

### Trade-off

Express needs discipline. Route handlers can become large if business logic is not moved into services. The project avoids that by keeping controllers thin.

## 3. Database: PostgreSQL

### Problem

The domain has connected records. Donations, blood units, requests, offers, and transfers must stay consistent.

### Options considered

- PostgreSQL.
- A document database.
- A key-value store.

### Decision

Use PostgreSQL as the system of record.

### Reason

The data is relational. Foreign keys, transactions, and constraints match the domain. One database also keeps the first release simple.

### Trade-off

PostgreSQL is less flexible for unstructured data. The project does not need that flexibility for core workflows.

## 4. ORM: Prisma

### Problem

The API needed typed database access and versioned schema changes.

### Options considered

- Raw SQL.
- Another ORM.
- Prisma.

### Decision

Use Prisma 7.

### Reason

Prisma gives typed queries, a schema file, and versioned migrations. It works with local PostgreSQL and Neon.

### Trade-off

Prisma adds an abstraction layer. Some complex queries need care. Migrations must be reviewed before production use.

## 5. API versioning

### Problem

Clients need a stable API while the backend changes.

### Options considered

- No version prefix.
- A `/api/v1` prefix.

### Decision

Use `/api/v1` for all business routes.

### Reason

A version prefix gives a stable boundary. Future changes can add `/api/v2` without breaking existing clients.

### Trade-off

The prefix adds a small amount of URL length. That cost is low compared with breaking clients.

## 6. Validation: Zod

### Problem

Invalid input should not reach services.

### Options considered

- Manual checks in controllers.
- A validation library.

### Decision

Use Zod at the request boundary.

### Reason

Zod parses and validates input. Controllers receive clean values instead of raw `req.body`. Only field paths are logged, not values.

### Trade-off

Validation schemas add code. They also need updates when request shapes change.

## 7. Authentication: JWT with refresh tokens

### Problem

Donors and hospitals need secure login without sending passwords on every request.

### Options considered

- Session cookies only.
- Access tokens only.
- Access tokens plus refresh tokens.

### Decision

Use short-lived access tokens and rotating, revocable refresh tokens.

### Reason

Access tokens keep request authentication simple. Refresh tokens allow logout and session revocation. Rotating refresh tokens reduces replay risk.

### Trade-off

Token handling adds frontend and backend complexity. Refresh failures can send users back to login.

## 8. Authorization: separate donor and hospital actors

### Problem

Donors and hospitals have different capabilities. A donor should not manage hospital inventory. A hospital should not view another hospital's private data.

### Options considered

- One user table with a role field.
- Separate donor and hospital authentication and ownership checks.

### Decision

Use separate donor and hospital authentication. Reload the actor from the database on each request. Check ownership in services.

### Reason

The actors have different capabilities and data. Reloading from the database keeps role changes effective immediately. Service-level checks keep authorization close to business rules.

### Trade-off

There are two auth paths to maintain. Some code is duplicated between donor and hospital flows.

## 9. Transactions for donation and transfer operations

### Problem

A donation must create a blood unit. A blood request must reserve units and create a transfer. Partial writes would leave bad data.

### Options considered

- Separate writes without a transaction.
- One database transaction for related writes.

### Decision

Use one transaction for donation, blood unit, and source update. Use one flow for offer selection, unit reservation, and transfer creation.

### Reason

A donation can never exist without its unit. A transfer can never exist without reserved units. Transactions keep these records consistent.

### Trade-off

Transactions hold database locks for longer. They must be kept small and focused.

## 10. Preventing duplicate blood-unit allocation

### Problem

Two hospitals can try to reserve the same unit at the same time.

### Options considered

- Application-level checks only.
- Conditional updates and row locks inside a transaction.

### Decision

Use conditional updates and row locks inside a transaction.

### Reason

The database decides which request wins. The losing request fails or retries. This prevents the same unit from being allocated twice.

### Trade-off

Locks can reduce throughput under heavy contention. The project accepts that trade-off for correctness.

## 11. Concurrent appointment booking

### Problem

Two donors can try to book the same slot. One donor can try to book two active appointments.

### Options considered

- Application checks only.
- Serializable transaction with conflict handling.

### Decision

Run the active appointment check, slot conflict check, and insert inside a serializable transaction. Convert write conflicts into a clear conflict error.

### Reason

Serializable isolation prevents both requests from succeeding. The user gets a clear message instead of duplicate bookings.

### Trade-off

Serializable transactions can fail under contention. The service handles that case by returning a conflict response.

## 12. State machines

### Problem

Appointments, blood units, and transfers can move through several states. Invalid jumps must not be saved.

### Options considered

- Free status updates.
- Explicit state machines in services.

### Decision

Use explicit state machines.

### Reason

Only valid transitions are allowed. Invalid transitions return an error before the database changes.

### Trade-off

State machines add code and require maintenance when workflows change.

## 13. Idempotency

### Problem

Network retries can create duplicate donations or transfers.

### Options considered

- No duplicate protection.
- Idempotency keys stored in the database.

### Decision

Store idempotency keys in the database.

### Reason

A retried write returns the stored result instead of creating a duplicate record.

### Trade-off

Idempotency requires extra table writes and key management.

## 14. Request and offer model

### Problem

A blood request may need responses from several hospitals.

### Options considered

- One fixed donor and one hospital per request.
- A request with multiple independent offers.

### Decision

Use a request and offer model.

### Reason

Multiple hospitals respond independently. The request leaves the open state only when an offer is selected.

### Trade-off

The model has more entities and more state transitions to manage.

## 15. Separate campaign registration and blood unit

### Problem

A donor can register for a campaign. A donation can later produce a blood unit. These have different lifecycles.

### Options considered

- One entity for both participation and inventory.
- Separate `CampaignRegistration` and `BloodUnit` entities.

### Decision

Keep `CampaignRegistration` and `BloodUnit` separate.

### Reason

Participation and physical inventory change at different times and for different reasons. Separate entities keep each lifecycle clear.

### Trade-off

The model has more tables and joins.

## 16. UTC-safe date handling

### Problem

Appointment and campaign checks can shift by a day when servers run in different time zones.

### Options considered

- Local date math.
- UTC-safe date comparisons.

### Decision

Use UTC-safe date comparisons.

### Reason

The checks use the same calendar date regardless of server time zone.

### Trade-off

Date code becomes more careful and slightly harder to read.

## 17. Frontend: Next.js

### Problem

The frontend needs pages, routing, forms, and API integration.

### Options considered

- A plain React app.
- Next.js.

### Decision

Use Next.js with React and TypeScript.

### Reason

Next.js gives routing, builds, and a production-ready structure. TypeScript helps catch errors before runtime.

### Trade-off

Next.js adds framework complexity. Build configuration must be managed carefully.

## 18. Deployment: Render, Vercel, and Neon

### Problem

The project needs a backend host, frontend host, and managed database.

### Options considered

- Self-hosted servers.
- Managed platforms.

### Decision

Use Render for the backend, Vercel for the frontend, and Neon for PostgreSQL.

### Reason

Managed platforms reduce setup work. They provide deployment, scaling, and database backups without manual server management.

### Trade-off

The project depends on platform limits and pricing. Some behavior is controlled by provider settings.

## 19. Docker

### Problem

Local development and production builds must be repeatable.

### Options considered

- Install everything directly on the machine.
- Docker Compose for local services and a Docker image for production.

### Decision

Use Docker Compose for local services and a multi-stage Dockerfile for production.

### Reason

Compose starts Postgres, Redis, Prometheus, and Grafana together. The production image uses `npm ci --omit=dev`, generates Prisma, runs as a non-root user, and applies migrations at startup.

### Trade-off

Docker adds setup complexity. The production image must stay aligned with the runtime.

## 20. CI/CD: GitHub Actions

### Problem

Changes must be tested before they reach production.

### Options considered

- Manual testing and deployment.
- GitHub Actions workflows.

### Decision

Use GitHub Actions for CI and production deployment.

### Reason

CI runs lint, typecheck, unit, integration, and end-to-end tests. It also builds the frontend and Docker image. Production deployment runs only after successful CI.

### Trade-off

Workflows need maintenance. Secrets and environment settings must be configured correctly.

## 21. Logging: Pino

### Problem

Production issues need structured, traceable logs.

### Options considered

- `console.log`.
- Pino.

### Decision

Use Pino.

### Reason

Pino writes structured JSON logs. It supports request IDs, consistent log levels, and redaction of secrets. It works well with container platforms.

### Trade-off

Structured logs are less readable in local development. The project uses `pino-pretty` only in development.

## 22. Observability: Prometheus and Grafana

### Problem

The API needs basic metrics and dashboards.

### Options considered

- Logs only.
- Prometheus metrics with Grafana.

### Decision

Use Prometheus and Grafana.

### Reason

Prometheus collects HTTP metrics. Grafana displays them. This gives latency and status code visibility.

### Trade-off

Metrics add code and infrastructure. Business metrics are defined but not all are wired yet.

## 23. Testing tools

### Problem

The project needs fast unit tests and realistic integration tests.

### Options considered

- Jest.
- Vitest.
- Other test runners.

### Decision

Use Vitest for unit and integration tests. Use Supertest for HTTP assertions. Use k6 for load tests.

### Reason

Vitest is fast and works well with the project setup. Supertest tests real Express routes. k6 measures latency and throughput under load.

### Trade-off

Integration tests need a real PostgreSQL database. Load tests need a running API and stable data.

## 24. Redis and BullMQ

### Problem

Background jobs and notification delivery need a queue.

### Options considered

- Synchronous processing only.
- Redis and BullMQ.

### Decision

Use Redis and BullMQ for background jobs, with Redis disabled by default.

### Reason

Queues keep slow work outside request handling. Disabling Redis by default keeps local and simple deployments easy.

### Trade-off

Notification providers and some scheduled jobs remain incomplete. Redis must be configured and monitored in production.

## 25. Error handling

### Problem

API errors must be consistent and safe.

### Options considered

- Scattered try/catch blocks.
- `AppError`, `asyncHandler`, and one central error handler.

### Decision

Use `AppError`, `asyncHandler`, and one central error handler.

### Reason

Expected failures return clean messages. Unexpected failures are logged with stack traces. Internal details are not exposed to clients.

### Trade-off

All async routes must use `asyncHandler`. Error classes must stay consistent.

## 26. CORS

### Problem

The frontend and backend run on different origins.

### Options considered

- Allow all origins.
- An environment-driven allowlist.

### Decision

Use an environment-driven CORS allowlist with credentials.

### Reason

Deployments can change without code edits. Blocked origins are logged instead of throwing.

### Trade-off

The allowlist must be configured correctly for each environment.

## Feature deep dive

### Donor workflow

A donor registers and logs in. The donor updates their profile, checks eligibility, searches hospitals, books an appointment, and views donation history. The donor can also register for campaigns.

Why: donors need one place to manage their donation activity. The workflow keeps eligibility and appointment rules in the service layer.

### Hospital workflow

A hospital registers and logs in. The hospital views the dashboard, manages appointments, creates campaigns, views inventory, creates blood requests, reviews offers, and completes transfers.

Why: hospitals need operational control without accessing other hospitals' private data. Ownership checks enforce that boundary.

### Donation-to-inventory workflow

A donor books an appointment or registers for a campaign. The hospital confirms the appointment. The hospital records the donation. The donation, blood unit, and source update are written in one transaction. The blood unit appears in inventory. The donor donation count and eligibility update.

Why: a donation must always create its blood unit. A missing unit would break traceability and inventory.

### Request-to-transfer workflow

Hospital A creates a blood request. Hospital B accepts it and offers units. Hospital A selects one offer. The system reserves selected units, declines other offers, and creates a transfer. Hospital B dispatches the transfer. Hospital A receives it. Either side completes it. Final inventory and transfer history update.

Why: this model supports multiple hospitals without a fixed one-to-one link. It keeps allocation safe through transactions.

### Eligibility workflow

Eligibility checks donation history, donation interval, and health screening rules. A donor can only book when eligible.

Why: donation safety requires rules before booking. Central rules keep behavior consistent.

### Notification workflow

The system creates in-app notifications and queues background jobs. Redis and BullMQ handle jobs when enabled.

Why: notifications should not block main request handling. Queues allow retries and background processing.

Current limitation: email, SMS, and push providers are stubs.

### Dashboard workflow

Donor and hospital dashboards aggregate appointments, campaigns, inventory, requests, and donations.

Why: users need a quick operational view without calling many endpoints manually.

## Additional decisions worth recording

### Why not microservices?

The first release needed consistent transactions across donations, units, requests, and transfers. A monolith keeps those transactions simple. Microservices would add network boundaries before the domain needs them.

### Why not a document database?

The domain is relational. Foreign keys and transactions are central. PostgreSQL fits that model.

### Why not access tokens only?

Access tokens alone cannot be revoked easily. Refresh tokens allow logout and session revocation.

### Why not allow all origins in CORS?

An allowlist prevents unknown websites from using authenticated browser requests. It also makes deployments explicit.

### Why not run migrations manually in production?

Manual migrations are error-prone. `prisma migrate deploy` applies committed migrations in order. CI runs the same command against a test database first.

### Why not use `console.log`?

Console logs are unstructured and hard to search. Pino gives JSON logs, request IDs, levels, and redaction.

### Why not skip integration tests?

Unit tests cannot prove that routes, database constraints, and transactions work together. Integration tests catch those failures.

### Why not deploy directly from a local machine?

Local deploys are hard to reproduce. GitHub Actions builds and tests the exact commit before deployment.

## Known limitations

- Notification delivery providers are stubs.
- Redis is disabled by default.
- Some older placeholder pages and direct transfer creation paths need cleanup.
- Forgot password is not implemented.
- Full browser end-to-end tests are not automated.
- Automated test coverage does not cover every frontend interaction.
- Production Render, Vercel, and Neon configuration must be verified by the owner.

## Evidence to collect for a portfolio

- System architecture diagram.
- Database ER diagram.
- API documentation screenshot.
- Authentication flow diagram.
- Transaction and concurrency test results.
- Unit, integration, and end-to-end test results.
- k6 performance reports.
- Security control list.
- Deployment architecture diagram.
- CI/CD pipeline screenshot.
- Logs, metrics, and dashboard screenshots.
- Important decisions and trade-offs.
- Technical challenges and lessons learned.
