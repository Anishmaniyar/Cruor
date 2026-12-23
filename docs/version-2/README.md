# Cruor Version 2

Version 2 is the production-hardening release. It keeps the V1 feature set and adds security, reliability, testing, deployment, logging, and documentation.

## How we built it

- Added security headers, CSRF protection, rate limiting, and production environment validation.
- Added transactions, idempotency, conditional updates, and explicit state machines.
- Added unit, integration, end-to-end, and load tests.
- Reworked Docker into a multi-stage production image.
- Added GitHub Actions for CI and production deployment.
- Added Pino logging with request IDs and redaction.
- Added technical, migration, CI/CD, and recovery documentation.

## Why we built it this way

- Production needs safe defaults and clear failure modes.
- Automated tests catch regressions before deployment.
- Docker and CI make builds repeatable.
- Structured logs make production issues traceable.
- Documentation keeps the project usable after handover.

## Key decisions

- Use npm as the only package manager.
- Use GitHub Actions for CI and deployment.
- Deploy the backend to Render and the frontend to Vercel.
- Use Neon for PostgreSQL.
- Gate production deployment on successful CI.
- Run `prisma migrate deploy` in production.
- Use a GitHub `production` environment for deployment secrets.

## Documents

- [Technical documentation](../architecture/TECHNICAL.md)
- [Deployment](../operations/DEPLOYMENT.md)
- [CI/CD](../operations/CI_CD.md)
- [Database migrations](../operations/DATABASE_MIGRATIONS.md)
- [Recovery](../operations/RECOVERY.md)
