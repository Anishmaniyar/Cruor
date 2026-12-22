# API security review

Last reviewed: 2026-12-22.

## Controls

| Control | Status | Where |
| --- | --- | --- |
| Security headers | On | `helmet()` in `apps/api/src/app.js` |
| CORS allow-list | On | `apps/api/src/config/cors.js` and `CORS_ORIGINS` |
| Rate limit on login and hospital login | 10 failures / 15 min / IP | `middleware/rateLimiter.js` |
| Rate limit on registration | 20 / hour / IP | `middleware/rateLimiter.js` |
| Rate limit on password change | 30 / 15 min / IP | `middleware/rateLimiter.js` |
| Input validation | Zod on write routes | `validateRequest` and `validateUuidParam` |
| SQL injection | Prisma ORM; two raw queries use tagged parameters | repositories |
| XSS | JSON API; React escapes output; no `innerHTML` | API and web |
| CSRF | Origin allow-list for cookie-authenticated writes | `middleware/csrfGuard.js` |
| Cookies | `httpOnly`, `secure` and `sameSite=none` in production, `path=/` | `auth.utils.js` |
| Secrets | `.env` is ignored in both apps; no keys tracked in git | `.gitignore` files |
| Sensitive fields | Profile responses select explicit fields; no password hash | auth controllers |
| Log redaction | Password, hash, token, cookie and header fields | `utils/logger.js` |
| Authorization | Route middleware plus ownership checks in services | controllers and services |

## CSRF design

The web app and API use different sites in production. The auth cookie
therefore uses `SameSite=None; Secure`, which browsers send on cross-site
requests. `csrfGuard` blocks any cookie-authenticated write unless the
`Origin` or `Referer` matches the allowed frontend origins.

Bearer-token requests skip the check. A browser does not attach a bearer
token automatically, so those requests are not forgeable by another site.

## Known limits

- Rate limit counters live in process memory. With more than one API
  instance, use a shared store such as Redis so the limit applies globally.
- There is no account lockout. A distributed attacker can spread attempts
  across many IP addresses.
- Helmet CSP is off for the Swagger UI pages because they use inline scripts.
  The JSON API does not serve HTML.
- The load database and test database use a local password. They are not
  production databases and are not tracked in git.

## Tests

```bash
cd apps/api
TEST_DATABASE_URL="postgresql://cruor:testpass123@localhost:54330/cruor_test" \
  npx vitest run ../../test/integration/security.test.js
```

The test covers headers, CORS, CSRF, bearer clients, sensitive fields, and
malformed ids.
