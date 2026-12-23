# API quality rules

## Response format

Success:

```json
{ "status": "success", "data": {}, "message": "optional", "results": 1 }
```

Error:

```json
{ "status": "fail", "message": "Readable reason", "requestId": "..." }
```

- `4xx` errors use `status: "fail"`.
- `5xx` errors use `status: "error"`.
- Internal errors return a generic message. Database errors and stack traces are
  never sent to clients. Stack traces are only logged.

## Status codes

| Code | Meaning |
|---|---|
| 200 | Read or update succeeded |
| 201 | Resource created |
| 400 | Invalid input or invalid state change |
| 401 | Not authenticated |
| 403 | Not allowed to change this resource |
| 404 | Resource not found |
| 409 | Conflict (duplicate, capacity, or concurrent change) |
| 500 | Unexpected server error |

## Validation

- Request bodies, params, and query values are validated with Zod through
  `validateRequest`.
- Validation errors return 400 and join all field messages.
- Logs record failed field paths only, never values.

## Pagination, filtering, and sorting

Paginated endpoints:

- `GET /api/v1/appointments/my` and `/hospital-my`
- `GET /api/v1/blood-units/inventory`
- `GET /api/v1/blood-transfers/sent` and `/received`
- `GET /api/v1/blood-requests/offers/incoming` and `/outgoing`

These return `data` plus:

```json
{ "pagination": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }
```

- `page` starts at 1.
- `limit` defaults to 20 and is capped at 100.
- Lists are sorted newest first unless the endpoint documents another order.

Filters:

- Appointments: `status`.
- Blood inventory: `bloodGroup`, `status`.
- Offers: none yet.

## Database queries

- Related data is loaded with `include` or `select` in the same query.
- Offer and transfer lists include their hospital and request data in one query.
- Paginated lists run the page query and the count in parallel.

## Known gaps

- Campaigns, donations, blood requests, and notifications lists are not
  paginated yet.
- Response bodies are not validated at runtime.
- Swagger coverage is partial and will be completed next.
