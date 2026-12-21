# Cruor Testing Audit

> Status: Baseline audit of the existing repository. Prepared before test implementation.
> Repository: `C:\Users\Pankaj\OneDrive\Desktop\FULL STACK\Cruor`
> Backend: `apps/api` (Node 20, Express 5, TypeScript/JS, Prisma 7, PostgreSQL 15)

---

## 1. Existing repository architecture

Monorepo with two apps under `apps/`:
- `apps/api` — backend API (Express 5, route → controller → service → repository layer).
- `apps/web` — frontend (Next.js 16).

Backend entry: `src/server.js` → `src/app.js` → `src/routes/index.js` mounts versioned routes under `/api/v1`.

Route modules (all under `src/modules/<domain>/`):
| Module | Routes file | Auth middleware | Notes |
|---|---|---|---|
| auth | `auth/auth.routes.js` | — (public) | user + hospital register/login/profile/password/refresh/logout |
| hospitals | `hospital/hospital.routes.js` | partial (verifyHospital on PATCH only) | public list/search, self update |
| appointments | `appointments/appointment.routes.js` | verifyUser / verifyHospital | book/my/cancel/confirm/no-show/complete |
| campaigns | `campaign/campaign.routes.js` | verifyUser / verifyHospital | create/view/register/cancel-registration |
| donations | `donations/donation.routes.js` | verifyHospital / verifyUser | record via appointment / campaign registration / my / hospital |
| blood-units | `blood-units/bloodUnit.routes.js` | verifyHospital | inventory / by-id / status update / expire |
| blood-requests | `blood-request/bloodRequest.routes.js` | verifyHospital | create/my/available/accept/reject/cancel/select-offer |
| blood-transfers | `blood-transfer/bloodTransfer.routes.js` | verifyHospital | create/sent/received/by-id/cancel/status |
| notifications | `notifications/notification.routes.js` | verifyUser | list/read/delete/read-all |
| eligibility | `eligibility/eligibility.routes.js` | verifyUser | check / screening |
| dashboard | `dashboard/dashboard.routes.js` | verifyUser | donor dashboard aggregate |

Cross-cutting:
- `src/middleware/validateRequest.js` — Zod request validation (400 on failure).
- `src/middleware/authorize.js` — `verifyUser` (Bearer JWT → `req.user`), `verifyHospital` (Bearer JWT → `req.hospital`), `restrictTo(...roles)`.
- `src/middleware/authenticate.js` — empty file (unused).
- `src/utils/appError.js`, `asyncHandler.js`, `jwt.js`, `logger.js` (pino), `cookies.js` (empty), `response.js` (empty).
- `src/config/env.js` — Zod-validated env (`NODE_ENV`, `LOG_LEVEL`, `PORT`).
- `src/config/redis.js` — Redis disabled (`redisClient = null`); config object left active.
- `src/metrics.js` — Prometheus counters/gauges + middleware.
- `src/db.js` — PrismaClient via `@prisma/adapter-neon` (Neon serverless, WebSocket). **Throws if `DATABASE_URL` is missing.**

Database: `prisma/schema.prisma` (PostgreSQL). Key models: `User`, `Hospital`, `Appointment`, `Campaign`, `CampaignRegistration`, `Donation`, `BloodUnit`, `BloodRequest`, `BloodRequestResponse`, `BloodTransfer`, `TransferBloodUnit`, `HealthScreening`, `Notification`, `IdempotencyKey`, `RefreshToken`. Enums: `TransferStatus`, `NotificationPriority`, `NotificationStatus`, `NotificationType`.

Seed: `prisma/seed.js` (deterministic donor/hospital ids and passwords: `Donor@1234` / `Hospital@1234`).

Docker: `docker-compose.yml` includes `docker/api/compose.yml`, `postgres`, `redis`, `prometheus`, `grafana`. API container builds from `apps/api/Dockerfile`.

---

## 2. Existing testing tools and infrastructure

| Tool | Present? | Version | Used? |
|---|---|---|---|
| Vitest | Yes | ^2.0.5 (devDep) | `vitest.config.ts` exists; `pnpm test` runs `vitest run` but **no test files exist** |
| Supertest | Yes | ^7.0.0 (devDep) | Installed, not imported anywhere |
| k6 | Yes (system) | `k6 OK` on host | Not present in repo |
| Prisma | Yes | ^7.9.0 | Migrations present under `prisma/migrations/` |
| `test/` dir | Yes (root) | Empty | No files |

`apps/api/vitest.config.ts`:
- environment: node
- alias `@` → `/app/src` (Docker-centric path; local path is `apps/api/src`)
- coverage provider: v8
- plugin: `vite-tsconfig-paths`

No `tests/` folder exists inside `apps/api`. Root `package.json` `test` script passes `../../test/unit ../../test/integration` (non-existent paths). No CI workflows present.

---

## 3. Feature/module inventory (actual implementation state)

### Donor-side

| Feature | State | Evidence |
|---|---|---|
| Donor registration (email/password/phone/DOB/bloodGroup/gender) | Implemented | `auth.controller.registerUser`, Zod schema (name 3-25, password 6-20, email, DOB ≥13y, bloodGroup enum) |
| Donor login | Implemented | `auth.controller.loginUser` (bcrypt.compare, access+refresh httpOnly cookies) |
| Refresh token rotation | Implemented | `auth.service.refreshAccessToken` (hash lookup, revoke old, issue new, 7-day TTL) |
| Logout | Implemented | clears cookies + revokes all user refresh tokens |
| Get current user profile | Implemented | `getCurrentUser` (selects id/name/email/gender/DOB/bloodGroup/phoneNo) |
| Change password | Implemented | `changePassword` (verifies currentPassword, rehashes) |
| Forgot/reset password | Missing | Commented-out stubs only |
| Donor dashboard | Implemented | `dashboard.controller.getDashboard` (totalDonations, lastDonation, nextAppointment, nearByCampaigns, livesImpacted=total*2) |
| Donation history | Implemented | `donation.controller.viewMyDonationsUser` / `viewMyDonationUserId` |
| Eligibility check | Implemented | `eligibility.service.checkEligibilityService` (90-day whole blood interval from last COMPLETED donation) |
| Health screening | Implemented | `submitScreeningService` + `evaluateScreeningRules` (fever/meds/weight<50/pregnant/travel/tattoo<6mo/surgery<6mo) |
| Appointment booking | Implemented | `appointment.service.bookAppointmentService` (one active appt per user, slot conflict, future date) |
| Appointment cancel | Implemented | cannot cancel COMPLETED/NO_SHOW |
| Campaign discovery | Implemented | `viewCampaign` (ACTIVE, date >= today) |
| Campaign registration | Implemented | duplicate prevention (`@@unique([userId,campaignId])`), capacity (`registeredCount >= targetDonors`), date-not-past |

### Hospital-side

| Feature | State | Evidence |
|---|---|---|
| Hospital registration | Implemented | `registerHospital` (email/phone/registrationId uniqueness) |
| Hospital login | Implemented | `loginHospital` |
| Hospital profile (self) | Implemented | `getCurrentHospital`, `updateHospital` (ownership guard `req.hospital.id !== id`) |
| Hospital list/search | Implemented | `getHospitals` (public), `searchHospital` (name query) |
| Campaign management | Implemented | `createCampaign` (future date, end>start, target>0), `updateCampaign` (partial, time merging), `cancelCampaign` (empty stub), `completeCampaign` (empty stub) |
| Appointment management (hospital) | Implemented | confirm (BOOKED→CONFIRMED), no-show (CONFIRMED→NO_SHOW), complete (CONFIRMED→COMPLETED), list |
| Donation recording | Implemented | `donationAppointmentService` / `donationCampaignService` (transaction, idempotency key, creates BloodUnit with +42 day expiry, marks appointment COMPLETED / registration COMPLETED) |
| Donation reject | Implemented | `rejectDonationService` (status→REJECTED) |
| Blood inventory | Implemented | `inventoryRepository.getHospitalInventoryRepository` (groupBy bloodGroup where status=AVAILABLE), list with filters |
| Blood unit status | Implemented | `updateBloodUnitService` via `allowedTransitions` (AVAILABLE→RESERVED/EXPIRED/REJECTED; RESERVED→AVAILABLE/TRANSFERRED; TRANSFERRED→USED) |
| Blood unit expire | Implemented | `expireBloodUnitService` (only if expirationDate <= today) |
| Blood request create | Implemented | blocked if sufficient inventory, blocked if existing OPEN for same bloodGroup |
| Blood request accept/offer | Implemented | `acceptBloodRequestService` (must be OPEN, not own request, not already responded, sufficient units) |
| Blood request reject | Implemented | auto-FAILs request when ALL responses REJECTED |
| Blood request cancel | Implemented | requesting hospital only, OPEN only, declines accepted responses |
| Select offer | Implemented | `selectOfferService` → `selectOfferAtomicTxRepo` (lock request+response, reserve units, create transfer, decline other accepted, FULFILLED) |
| Blood transfer create | Implemented but **broken** | See bugs below |
| Transfer status lifecycle | Implemented | `updateTransferStatusService` via `allowedTransitions` (PENDING→DISPATCHED→RECEIVED→COMPLETED; CANCELLED terminal) |
| Notifications | Implemented (in-app) | registry → repository → Postgres; queue/worker reference BullMQ but Redis is disabled |

### Supporting

| Feature | State | Evidence |
|---|---|---|
| Idempotency keys | Implemented | `IdempotencyKey` model; used in donation + transfer services |
| DB transactions | Implemented | `prisma.\$transaction` in donation + transfer + blood-request flows |
| Row locking (`SELECT FOR UPDATE`) | Implemented | `findAndReserveUnitsWithLockTxRepo`, `selectOfferAtomicTxRepo`, transfer `lock:{mode:'update'}` |
| Refresh token revocation | Implemented | per-token + all-user revocation |
| Rate limiting | Declared | `express-rate-limit` dependency; not visibly wired to routes |
| CORS | Implemented | configurable origins, credentials |
| ETags disabled | Implemented | `app.set("etag", false)` |
| Cache-Control no-store | Implemented | on `/api/v1` |

---

## 4. Critical business rules (from code)

Auth:
- Password: bcrypt, 10 salt rounds; 6–20 chars.
- Access token: 15 min; refresh token: 7 days; refresh token hash stored (sha256).
- Rotation on every refresh: old revoked, new issued.
- Logout revokes ALL refresh tokens for the actor.
- User roles: `USER` / `HOSPITAL`. `restrictTo` checks `req.user?.role || req.hospital?.role`.

Appointments:
- One active (`BOOKED`/`CONFIRMED`) appointment per user at any time → 409.
- Slot conflict: same hospital + date + time + active status → 409.
- Date/time must be in the future → 400.
- Status lifecycle: BOOKED → CONFIRMED → COMPLETED; BOOKED/CONFIRMED → CANCELLED; CONFIRMED → NO_SHOW.
- COMPLETED / NO_SHOW cannot be cancelled → 400.

Campaigns:
- Date must not be in the past → 400.
- endTime strictly after startTime → 400.
- targetDonors > 0 → 400.
- Registration: not past date, no duplicate (`@@unique`), capacity enforced (`registeredCount >= targetDonors` → 409).
- Cancellation: not already CANCELLED, date not past.

Donations:
- Recorded via appointment (hospital-owned, not already donated) or campaign registration (hospital owns campaign, registration REGISTERED, not already donated).
- Idempotency key: returns cached result if status !== PENDING; otherwise IN_PROGRESS → COMPLETED.
- BloodUnit created per donation: componentType `WHOLE_BLOOD`, expiration = collectionDate + 42 days, status `AVAILABLE`.
- Donation status enum used: `COMPLETED` / `REJECTED` (validator).

Blood inventory:
- `currentStatus` transitions via `allowedTransitions` (AVAILABLE→RESERVED/EXPIRED/REJECTED; RESERVED→AVAILABLE/TRANSFERRED; TRANSFERRED→USED; USED/EXPIRED/REJECTED terminal).
- Inventory = bloodGroup grouped count where status=`AVAILABLE`.
- Expire only allowed when expirationDate <= today.

Blood requests:
- Create blocked if hospital already has enough AVAILABLE units for the bloodGroup → 400.
- Create blocked if an OPEN request already exists for same hospital+bloodGroup → 409.
- Respond (accept/reject): must be OPEN, not own request, not already responded → 409.
- Accept requires sufficient AVAILABLE units at responding hospital → 400.
- Reject auto-FAILs request when every response is REJECTED.
- Cancel: requester only, OPEN only, declines accepted responses.
- Select offer: atomic; reserves units, creates PENDING transfer, declines other accepted responses, marks request FULFILLED.

Blood transfers:
- Status lifecycle: PENDING→DISPATCHED→RECEIVED→COMPLETED; CANCELLED terminal (only PENDING cancellable).
- On COMPLETED: linked bloodUnits marked `AVAILABLE` (note: this appears to be a bug — completed transfer units should likely be USED/TRANSFERRED, not AVAILABLE).

Notifications:
- `NotificationRegistry[type]` required or 400. Template builds title/message. Persisted to Postgres. Queue dispatch is a no-op stand-in (Redis disabled).

---

## 5. Important edge cases

- Timezone handling: appointment date/time rebuilt from UTC components into a local datetime (`appointment.service` lines 28-34). Tests run in non-UTC TZ may shift day boundaries.
- `z.coerce.date()` + `.max(new Date())` for DOB; future-date rejection.
- Idempotency replay returns cached result with 200 (controller checks `donation.cached`).
- Concurrent slot booking: repository `findConflictingSlot` is a read-then-create, **not** atomic → two simultaneous bookings for the same slot can both pass the check (race condition).
- Concurrent campaign registration: `countCampaignRegistrations` then `createCampaignRegistration` is **not** atomic → oversubscription possible near capacity (unique constraint on `[userId,campaignId]` prevents duplicate user, but two different users can exceed `targetDonors`).
- Blood unit reserve is `SELECT FOR UPDATE` in transfer/select-offer, but `findAndReserveUnitsWithLockTxRepo` returns `null` when insufficient (no error thrown by caller in some paths).
- `completeTransferRepository` marks linked units `AVAILABLE` on COMPLETED (likely should be a terminal consumed state).
- `BloodRequest` has no `approvedByHospitalId` / `sourceHospital` / `hospitalId` / `unitsRequested` fields in the Prisma schema, but `bloodTransfer.service.js` references them (see bugs).
- Refresh-token `secure: true, sameSite: "none"` cookies require HTTPS; over HTTP (local tests) cookies may not be set by Supertest unless `secure` is relaxed — Supertest does not send back `secure` cookies over HTTP by default, which breaks refresh/login flows in integration tests unless handled.

---

## 6. Database dependencies

- Primary: PostgreSQL 15 (via `docker/postgres/compose.yml`, image `postgres:15-alpine`).
- `src/db.js` uses **Neon serverless adapter** (`@prisma/adapter-neon` + `ws`). It will NOT work against a plain `postgresql://` local URL — it expects a Neon connection string.
- No local `psql` client installed on host. Docker is available.
- Redis: declared in compose but **disabled in code** (`redisClient = null`). BullMQ `Queue`/`Worker` are constructed in `notification.queue.js` / `notification.worker.js` and will attempt connections when imported; server.js imports both workers.
- Migrations exist under `prisma/migrations/`; `prisma migrate deploy` applies them.
- Seed data available (`prisma/seed.js`) with fixed ids/passwords.

---

## 7. External service dependencies

| Service | Used in code | Test approach |
|---|---|---|
| Neon/PostgreSQL | `db.js` (adapter-neon) | Use a separate direct PrismaClient against a test PostgreSQL container; mock `db.js` import in tests |
| Redis / BullMQ | `notification.queue.js`, `notification.worker.js` | Disabled at runtime (`redisClient=null`); queue `.add()` is wrapped in try/catch that re-throws — services calling `NotificationService.send` will throw if queue init fails. In tests, avoid importing server.js/workers; import `app.js` directly (app.js does not import workers). |
| Email/Push/SMS providers | notification.worker.js | Stubbed TODO; not wired. |
| Prometheus/Grafana | metrics middleware | present in compose; not asserted in tests |

---

## 8. Potential concurrency and consistency risks

1. **Appointment slot race**: `bookAppointmentService` checks `findConflictingSlot` then creates — non-atomic. Two concurrent requests for the same hospital/date/time slot can both succeed.
2. **Campaign capacity race**: `countCampaignRegistrations` then `createCampaignRegistration` — non-atomic. `targetDonors` can be exceeded by concurrent different users.
3. **Active-appointment race**: `findActiveUserAppointment` then create — non-atomic; a user could get two active appointments concurrently.
4. **Blood unit double-reserve**: mitigated by `SELECT FOR UPDATE` in transfer and select-offer paths.
5. **Idempotency key**: PENDING→IN_PROGRESS→COMPLETED is not atomic across concurrent replays; two concurrent requests with same key could both see PENDING and both proceed.
6. **Transfer completion marks units AVAILABLE** — inconsistent with a consumed blood unit (data integrity risk).
7. `blood-transfer.service.js` references non-existent BloodRequest fields → runtime Prisma error (see bugs).

---

## 9. Recommended testing strategy

| Layer | Tool | Target | DB | Scope |
|---|---|---|---|---|
| Unit | Vitest | Pure logic (eligibility rules, blood-unit transitions, password hashing, jwt, zod schema parse/validation, asyncHandler/appError) | None (mocked repos) | Isolated, deterministic, fast |
| Integration | Vitest + Supertest | HTTP routes, middleware, validation, authz, controllers, services, Prisma queries, persistence, transactions, constraints, error responses | Real PostgreSQL container (direct PrismaClient; `db.js` mocked to the test client) | Critical workflows + concurrency |
| Load | k6 | Auth, appointments, campaigns, inventory, blood-requests, transfers | Dedicated staging/perf environment (never production) | Staged 10 → 100 VUs; smoke first |

Unit tests mock repositories/services where appropriate but **do not** connect to a real DB. Integration tests **do not** mock Prisma — they use a real PrismaClient against a real test database.

---

## 10. Missing test infrastructure

- No `apps/api/tests/` directory exists.
- No unit, integration, or load test files exist.
- Root `package.json` `test` script references non-existent `../../test/unit` and `../../test/integration`.
- No `vitest` setup files (test DB lifecycle, cleanup, auth helpers).
- No k6 load-test files.
- No CI workflow (`.github/workflows` absent).
- No `.env.test` or test database configuration.
- `db.js` hardcodes the Neon adapter; no test-friendly direct-connection PrismaClient path.

---

## 11. Test coverage matrix

| Module | Business behaviour | Unit test | Integration test | Load test | Priority |
|---|---|---|---|---|---|
| Auth | Password hashing (bcrypt 10 rounds) | Yes | — | — | High |
| Auth | Access token (15 min) / refresh token (7 days) generation | Yes | — | — | High |
| Auth | Refresh token validation & rotation (revoke old, issue new) | Yes | Yes | — | High |
| Auth | Session revocation (logout revokes all tokens) | — | Yes | — | High |
| Auth | Role/permission checks (USER vs HOSPITAL) | Yes | Yes | — | High |
| Auth | Invalid auth scenarios (bad creds, missing token, expired) | Yes | Yes | Yes | High |
| Auth | Donor register → login → profile | — | Yes | Yes | High |
| Auth | Hospital register → login → protected APIs | — | Yes | Yes | High |
| Appointments | Validation (future date, HH:MM) | Yes | — | — | High |
| Appointments | One active appointment per user | Yes | Yes | — | High |
| Appointments | Slot conflict (same hospital/date/time) | Yes | Yes | Yes | High |
| Appointments | State transitions (BOOKED→CONFIRMED→COMPLETED; cancel rules) | Yes | Yes | — | High |
| Appointments | Concurrent conflicting bookings | — | Yes | Yes | High |
| Campaigns | Validation (future date, end>start, target>0) | Yes | — | — | High |
| Campaigns | Duplicate registration prevention | Yes | Yes | — | High |
| Campaigns | Capacity limit (targetDonors) | Yes | Yes | Yes | High |
| Campaigns | Concurrent registration near capacity | — | Yes | Yes | High |
| Donations | Validation (bloodGroup enum, volume>0) | Yes | — | — | High |
| Donations | Eligibility (90-day whole blood interval) | Yes | — | — | High |
| Donations | Donation date handling & blood-unit +42d expiry | Yes | Yes | — | High |
| Donations | Duplicate donation prevention (appointment/registration) | Yes | Yes | — | High |
| Donations | Idempotency key replay | — | Yes | — | High |
| Donations | Transaction rollback on failure | — | Yes | — | High |
| Blood inventory | Status transitions (allowedTransitions) | Yes | — | — | High |
| Blood inventory | Expiry rules (only when expirationDate <= today) | Yes | Yes | — | High |
| Blood inventory | Availability calculation (groupBy AVAILABLE) | — | Yes | Yes | High |
| Blood requests | Validation (bloodGroup, unitsRequired≥1, priority, reason) | Yes | — | — | High |
| Blood requests | Blocked when sufficient inventory exists | Yes | Yes | — | High |
| Blood requests | Duplicate OPEN request per hospital+bloodGroup | Yes | Yes | — | High |
| Blood requests | Accept/reject rules (not own, OPEN, sufficient units) | Yes | Yes | — | High |
| Blood requests | Auto-FAIL when all responses rejected | Yes | Yes | — | High |
| Blood requests | Offer selection (atomic, reserve units, decline others) | Yes | Yes | Yes | High |
| Blood requests | Concurrent offer selection | — | Yes | Yes | High |
| Blood transfers | Valid status transitions | Yes | — | — | High |
| Blood transfers | Invalid transition prevention | Yes | Yes | — | High |
| Blood transfers | Transfer creation lifecycle | — | Yes | Yes | Medium* |
| Notifications | Payload construction (registry templates) | Yes | — | — | High |
| Notifications | Recipient selection / ownership (403 on other user's notif) | Yes | Yes | — | High |
| Notifications | CRUD + mark read / read-all / delete | — | Yes | — | Medium |
| Eligibility | Screening rules (fever/weight<50/pregnant/tattoo/surgery) | Yes | — | — | High |
| Eligibility | Eligibility check (interval from last donation) | Yes | Yes | — | High |
| Dashboard | Donor dashboard aggregate | — | Yes | — | Medium |

\* Blood-transfer creation currently references non-existent `BloodRequest` fields (`approvedByHospitalId`, `sourceHospital`, `hospitalId`, `unitsRequested`) → **broken at runtime** (see Known bugs). Integration test documents expected behaviour but asserts the current failure.

---

## 12. Business rules needing clarification (do not invent)

- `BloodTransfer` completion marks linked blood units `AVAILABLE` (should probably be `USED`/`TRANSFERRED`). Confirm intended terminal state.
- `BloodRequest` has no `approvedByHospitalId` / `sourceHospital` / `unitsRequested` columns, yet `bloodTransfer.service.js` reads them. Confirm whether the schema is incomplete or the service is stale.
- `cancelCampaign` and `completeCampaign` controllers are empty stubs. Confirm if intentional.
- `notification.worker.js` `sendEmail` references out-of-scope `notification.id` → runtime ReferenceError. Confirm channel implementation status.
- Refresh/access cookies use `secure: true, sameSite: "none"` — confirm local dev over HTTP is expected to work (cookies won't be sent over insecure HTTP).
- `findConflictingSlot` / active-appointment / campaign-capacity races are non-atomic. Confirm whether optimistic locking or DB constraints should be added.
- Eligibility `sendEligibilityReminderService` references undefined `EligibilityRepository` and `DONATION_INTERVALS`. Confirm intended implementation.

---

## Known bugs discovered during inspection (documented, not fixed)

1. `apps/api/src/modules/blood-transfer/bloodTransfer.service.js:41,48,113,133` — reads `bloodRequest.approvedByHospitalId`, `bloodRequest.sourceHospital.name`, `bloodRequest.hospitalId`, `bloodRequest.unitsRequested`. None exist on the `BloodRequest` model → `createBloodTransferService` throws a Prisma error at runtime. **Blood transfer creation is broken.**
2. `apps/api/src/modules/blood-transfer/bloodTransfer.service.js:41` — requires `status === "APPROVED"`, but no `APPROVED` status exists in code/schema (used: OPEN, CANCELLED, FAILED, FULFILLED). Transfer creation always rejects.
3. `apps/api/src/modules/eligibility/eligibility.service.js:83-125` — `sendEligibilityReminderService` references `EligibilityRepository` (not imported) and `DONATION_INTERVALS` (not defined) → `ReferenceError` at runtime.
4. `apps/api/src/modules/notifications/notification.worker.js:19` — `sendEmail` uses `notification.id` which is not a parameter → `ReferenceError`.
5. `apps/api/src/modules/campaign/campaign.service.js:256` — typo `"Registration already camcelled"` (cosmetic).
6. `apps/api/src/modules/blood-units/bloodUnit.service.js` / repository `markBloodUnitsTransferredRepository` — completed transfer sets units to `AVAILABLE` (likely data-inconsistency).

Tests will assert current behaviour where verifiable and document these bugs rather than silently weakening assertions or changing production logic.
