# Feature Status Audit (Phase 1)

Audit date: 2026-12-21  
Scope: `apps/api`, `apps/web`, `docker`, `prisma`, root config, existing tests.  
Context: work in this chat already added/verified unit+integration+k6 tests and fixed several real bugs (transfer lifecycle/notification enum, eligibility screening field, metrics handler, direct-PG adapter option). This doc lists **remaining/actual status**, not a fresh codebase tour.

## Status legend
| Status | Meaning |
|---|---|
| Complete | Implemented and verified by code/tests/run in this chat |
| Partial | Real implementation exists but missing wiring, validation, or full coverage |
| Missing | Not implemented |
| Broken | Implemented but known to fail / unsafe as-is |
| Mocked | UI exists but real functionality is absent or placeholder |

## 1. Repository / runtime structure
- Monorepo: `apps/api` (Express 5, Prisma 7, Postgres), `apps/web` (Next 16, React 19), `docker/*` compose fragments, `docs/`, root `test/`.
- API mount: `/api/v1/*` via `apps/api/src/routes/index.js`; health at `/api/v1/health`; docs at `/api/docs` + `/api/openapi.json`; metrics at `/metrics`.
- Frontend uses `apps/web/src/services/*` + axios (`NEXT_PUBLIC_API_URL`, Bearer token, refresh-on-401 redirect).
- No CI workflows (`.github/workflows` absent).

## 2. Feature status (backend)

| Feature | Status | Evidence / remaining work |
|---|---|---|
| Donor auth (register/login/logout/refresh/me/password) | Complete | Real controllers + Prisma + refresh-token rotation; frontend wired. |
| Hospital auth (register/login/logout/me/password/profile update) | Complete | Real controllers; frontend wired. |
| Forgot/reset password (donor + hospital) | Missing | No routes/controllers in active auth router. |
| Appointment booking/list/cancel (donor) | Complete | Routes + service rules + frontend pages. |
| Appointment confirm/no-show/complete (hospital) | Complete | Routes + service + frontend appointment detail actions. |
| Campaign create/update/list/register/cancel-registration (core) | Partial | Core flows implemented and tested; `cancelCampaignService`/`completeCampaignService` are empty stubs (no routes). |
| Donation recording (appointment/campaign), list, reject | Complete | Transactional service creates blood units; integration/unit coverage present. |
| Eligibility check + health screening submit | Complete | Fixed `recentTattoo` schema/repo drift; integration tests pass. |
| Eligibility reminder worker job | Broken | `sendEligibilityReminderService` references undefined `EligibilityRepository`/`DONATION_INTERVALS` (`eligibility.service.js`). |
| Blood unit inventory/list/detail/status/expire | Complete | Inventory/status/expiry routes implemented; integration tests pass. |
| Blood request create/my/available/accept/reject/cancel/select-offer | Partial | Real service logic; frontend covers create/list/detail/accept/reject/cancel. `select-offer` + responses API exist but no frontend action/page uses them. |
| Blood transfer lifecycle (status update/sent/received/detail/cancel) | Complete | Lifecycle fixed and integration-tested (PENDING→DISPATCHED→RECEIVED→COMPLETED). |
| Blood transfer creation from request | Broken | `createBloodTransferService` assumes fields/status not in schema (`approvedByHospitalId`, `sourceHospital`, `unitsRequested`, status `APPROVED`); creation route returns server error (covered by test as known bug). |
| Notifications (in-app DB + API) | Partial | DB create/list/read/delete works; queue worker/Redis integration is stubbed/disabled and `notification.worker.js` has bugs (`notification` undefined in `sendEmail`, failed-job handling incomplete). |
| Dashboard aggregate | Complete | Donor dashboard endpoint + frontend wired. |
| Hospital list/search/detail | Complete | Public routes + frontend booking flow uses them. |
| Metrics endpoint | Complete | `/metrics` fixed (await registry metrics, proper content-type, finish listener). |

## 3. Feature status (frontend)

| Feature | Status | Evidence / remaining work |
|---|---|---|
| Landing/login/signup | Complete | Real auth service calls. |
| Donor dashboard/appointments/book/campaigns/register/donations/profile | Complete/Partial | Wired to APIs; profile/security actions depend on backend behavior; no forgot-password UI. |
| Hospital login/register/dashboard/account | Complete/Partial | Wired to APIs; no forgot-password UI. |
| Hospital appointments + detail actions | Complete | Confirm/no-show/complete wired. |
| Hospital campaigns list/create/detail | Partial | Create/list/detail wired; no cancel/complete campaign UI (backend stubs missing too). |
| Hospital inventory list/detail/status/expire | Complete | Real API wiring. |
| Hospital inventory "Add" page | Mocked (by design) | `AddBloodUnitForm` is informational only; units are created via donation flow (no manual-create API). |
| Hospital blood requests list/detail/create | Partial | Uses available-requests + accept/reject/cancel/create; does not expose "my requests" management, responses list, or offer selection. |
| Hospital blood transfers list/detail/status | Partial | Uses sent transfers + status update/cancel; received transfers not surfaced; transfer creation not surfaced (and backend creation broken). |
| Hospital pages `/hospital/requests` and `/hospital/transfers` | Mocked | Static placeholders; real pages are `/hospital/blood-requests` and `/hospital/blood-transfers`. |
| Notifications UI | Missing | Backend notification routes exist; no frontend service/page consumes them. |
| Donation certificate/download, richer analytics | Missing/Unknown | No explicit certificate/download flow found in web routes/services. |

## 4. API / wiring gaps
- Frontend service exists for every major domain (`auth/appointment/campaign/donation/bloodUnit/bloodRequest/bloodTransfer/dashboard/hospital`); **no `notification` frontend service**.
- Backend endpoints with no clear frontend use: blood-request `GET /my`, `GET /:id/responses`, `GET /:id/my-response`, `POST /:id/select-offer/:responseId`; blood-transfer `GET /received` (service exists but page uses sent only); campaign cancel/complete (not implemented).
- Duplicate/overlapping transfer routes: legacy `POST /blood-transfers/:requestId` + new `POST /blood-transfers/`; both GET sent/received/`:id` registered twice.
- No frontend route calls notification APIs.

## 5. Mock / hardcoded / placeholder / dead code
- Mocked/placeholder UI: `apps/web/src/app/hospital/requests/page.tsx`, `apps/web/src/app/hospital/transfers/page.tsx`, `apps/web/src/components/hospital/inventory/AddBloodUnitForm.tsx` (informational).
- Dead/unused backend files: `apps/api/src/middleware/authenticate.js` (empty), `apps/api/src/utils/cookies.js` (empty), `apps/api/src/utils/response.js` (empty).
- Debug leftovers removed during this chat: `test/integration/debug-*.test.js`, `apps/api/debug-accept.js`, `apps/api/recreate-db.js`, `apps/api/test/helpers/recreate-db.js`.
- Hardcoded values remain by design/config: landing copy/stats, axios localhost fallback warning only (actual URL from env), seed passwords, test env secrets/ports.

## 6. Config / env / ops gaps
- `apps/api/.env` points to unreachable Neon DB (caused API container restart loop / P1001). Docker API cannot start until DB env is valid.
- `docker-compose.yml` still uses obsolete top-level `version` key (warning only).
- `apps/api/src/config/redis.js`/notification queue are disabled/null; worker startup assumes Redis.
- No CI workflow; no root lint/typecheck orchestration; web has lint only, API has typecheck only.
- `test/load` exists and is runnable, but full load/stress/soak runs require a running API + stable DB/Redis.

## 7. Tests / verification (current)
- Verified now: unit `42/42` passing; integration `59/59` passing; API typecheck passing; web lint passing.
- Coverage run previously in this chat: `101/101` tests passed, ~63% statements (via vitest coverage).
- k6 smoke/load executed against local test API: smoke 40 req 0% fail p95 5.94ms; load 410 req 0% fail p95 12.5ms (after metrics fix + `DATABASE_ADAPTER=pg`).
- Not verified: full browser E2E, production Neon/Render/Vercel config, real Redis/notification delivery, transfer-creation end-to-end.

## 8. Remaining work (priority order)
1. **Fix broken transfer creation** (`bloodTransfer.service.js`/repo/schema mismatch: non-existent fields/status) or remove dead route and align UI/API contract.
2. **Fix broken eligibility reminder job** (undefined repo/constants) and notification worker bugs/Redis-disabled behavior.
3. **Decide/fix placeholder hospital pages** (`/hospital/requests`, `/hospital/transfers`) — redirect or remove.
4. **Wire missing-but-real backend capabilities** where needed: notifications UI, blood-request my/offer-selection flow, received transfers view.
5. **Clean dead code/routes** (duplicate transfer routes, unused empty middleware/utils) after confirming no usage.
6. **Ops/config**: correct API env for Docker/Neon, add CI, add root verify scripts, document envs.

**Completion condition (this audit):** Remaining work is explicit; no feature is treated as complete based on page existence alone.
