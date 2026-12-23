# Cruor Version 1

Version 1 was the first working release. It put donor and hospital workflows into one API and one PostgreSQL database.

## How we built it

- Built a modular monolith with route, controller, service, and repository layers.
- Used Express 5, Prisma 7, and PostgreSQL.
- Added separate donor and hospital authentication.
- Implemented appointments, campaigns, donations, blood units, blood requests, transfers, and notifications.
- Ran the stack locally with Docker Compose.

## Why we built it this way

- One deployable unit was simpler for the first release.
- One database kept donations, units, requests, and transfers consistent.
- Prisma gave typed queries and versioned migrations.
- The service layer held business rules and ownership checks.

## Key decisions

- Use `/api/v1` as a stable API boundary.
- Use PostgreSQL as the system of record.
- Use one transaction for donation, blood unit, and source update.
- Use idempotency keys for retried writes.
- Use explicit state machines for units, transfers, and appointments.

## What was not finished in V1

- Blood transfer routes were unmounted.
- Notification delivery providers were stubs.
- Rate limiting and secure headers were declared but not fully wired.
- Business metrics were defined but not incremented.
- Automated tests were not present.
- The Docker build still needed its Prisma migration step fixed.

## Documents

- [What we built in V1](what-we-built.md)
- [Engineering decisions](engineering-decisions.md)
