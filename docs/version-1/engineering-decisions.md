# Cruor — V1: Engineering Decisions

| Decision | Why |
|---|---|
| Modular monolith with route → controller → service → repository layers | One deployable unit for v1; controllers stay thin while business rules and ownership checks live in services. |
| `/api/v1` prefix | A stable boundary for future API evolution without breaking existing clients. |
| PostgreSQL 15 as the system of record | The domain is relational and connected: donations, units, requests and transfers must be consistent in one place. |
| Prisma 7 with the Neon serverless adapter | Typed queries, versioned migrations, and a data layer that works with local and serverless Postgres. |
| Zod validation at the request boundary | Invalid input never reaches services; parsed values replace raw `req.body`, and only field paths are logged, never values. |
| `AppError` + `asyncHandler` + one central error handler | Consistent `{status, message}` responses; expected failures warn, unexpected failures are logged as errors. |
| Separate donor and hospital authentication | Different actors have different capabilities; roles are reloaded from the database on every request. |
| Access tokens plus rotating, revocable refresh tokens | Short-lived credentials, with logout able to revoke every session. |
| ETags disabled and `Cache-Control: no-store` on `/api/v1` | No stale appointment/inventory lists and no caching of authenticated responses. |
| Env-driven CORS allowlist with credentials | Deployments change without code edits; blocked origins are logged instead of throwing. |
| One transaction for donation → blood unit → source update | A donation can never exist without its unit; duplicate units are checked inside the transaction. |
| Idempotency keys stored in the database | Retried writes return the stored result instead of creating duplicate donations or transfers. |
| Conditional updates and row locks during allocation | The same unit cannot be reserved twice; only the selected offer wins and the others are declined. |
| Explicit state machines for units, transfers and appointments | Invalid lifecycle jumps are rejected at the service layer rather than silently persisted. |
| Request/offer model instead of a fixed 1:1 request | Multiple hospitals respond independently; the request moves out of `OPEN` only when an offer is selected. |
| `CampaignRegistration` and `BloodUnit` as separate entities | Participation and physical inventory each have their own lifecycle, independent of the campaign or donation event. |
| UTC-safe date comparisons | Avoids day-shift bugs where appointment and campaign checks crossed local midnight. |
| Request IDs and redacted pino logs | Requests can be traced end to end without logging passwords, tokens or personal data. |
| Prometheus HTTP metrics and structured counters | Latency and status codes are observable; business counters are defined for later wiring. |
| Compose `include` with one file per service | The root file stays small and each piece of infrastructure can change independently. |

## Trade-offs accepted for V1

- **Monolith over services:** simpler transactions and deployment; scale-out and isolation are deferred.
- **In-app notifications over delivery providers:** persistence and queueing are in place; email/SMS/push providers remain stubs.
- **Basic transfer flow over full scheduling:** cron registration, Bull Board and stronger concurrency guarantees are deferred.
- **Docs and tests over breadth of endpoints:** the API surface is covered by the V1 docs; automated suites are scaffolded under `test/` but not yet written.
