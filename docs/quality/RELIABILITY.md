# Application reliability

Last reviewed: 2026-12-22.

| Item | State | Notes |
| --- | --- | --- |
| Graceful shutdown | Done | SIGTERM/SIGINT close HTTP, workers, queue, and Prisma. Forced exit after 10s. |
| Startup DB check | Done | `SELECT 1` before listening. Bad database exits with code 1. |
| Runtime DB errors | Handled | Controllers use `asyncHandler`; errors become a 500 JSON response, not a crash. |
| Redis failures | Handled | Redis is off unless `REDIS_ENABLED=true`. Queue and worker errors are logged and do not stop the API. |
| External service failures | Handled | Notification queue failure is logged after the notification row is saved. The business request still succeeds. |
| Request timeouts | Configured | `requestTimeout` 30s, `headersTimeout` 10s, `keepAliveTimeout` 5s. |
| Unhandled rejection | Logged | Request fails; process stays up. |
| Uncaught exception | Logged, exit 1 | Unknown state, so the platform restarts the process. |
| Liveness | `GET /api/v1/health` | No dependencies. |
| Readiness | `GET /api/v1/health/ready` | Database query with 2s timeout. Returns 503 when the database is down. |

## Redis

Redis is optional:

```bash
REDIS_ENABLED=true
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
```

With Redis off, `notification.queue.js` and both worker modules export inert
stand-ins. Notifications are still written to PostgreSQL.

## Limitation

The graceful shutdown path is written for Linux containers. Windows cannot
send SIGTERM to a Node process in the same way, so the signal path was not
observed on this machine.
