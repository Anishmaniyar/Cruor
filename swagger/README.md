# Swagger / OpenAPI

This folder holds the API specification files.

| File | Purpose |
|---|---|
| `openapi.json` | Generated OpenAPI 3.0 snapshot of the Cruor API. |
| `generate.mjs` | Regenerates `openapi.json` from the API source. |
| `README.md` | This guide. |

The source of truth for the spec is `apps/api/src/docs/openapi.js` and its
schemas in `apps/api/src/docs/schemas.js`.

## How to access the docs

1. Start the API:

   ```bash
   cd apps/api
   npm run dev
   ```

   The API listens on port `3000` by default (`PORT` in `apps/api/.env`).

2. Open the Swagger UI:

   - http://localhost:3000/api/docs
   - http://localhost:3000/api-docs

3. Get the raw OpenAPI JSON:

   - http://localhost:3000/api/openapi.json
   - http://localhost:3000/api-docs-json

## How to use it

- Public endpoints, such as health, hospital list, and search, work without a
  login.
- Protected endpoints use the `accessToken` cookie. Log in first with
  `/api/v1/auth/login` or `/api/v1/auth/hospital-login`. The browser stores the
  cookie. Then call the protected endpoint from the same browser.
- Protected requests return 401 without a valid cookie.
- Paginated endpoints accept `page` and `limit` query values. The response
  includes a `pagination` object.

## Regenerate the snapshot

Run this from the project root after changing the API spec:

```bash
npm run swagger:generate
```

This rewrites `swagger/openapi.json`. Commit the new file with the API change.
