# Cruor — V1: What We Built

## Why

Donor scheduling, hospital campaigns, donation records and blood inventory were tracked separately, so a blood unit could not be traced back to the donor and event that produced it. V1 puts that lifecycle in one API with one PostgreSQL database as the source of truth.

## Scope

A single deployable Express 5 API (`/api/v1`) with two authenticated actors — donors and hospitals. Donors manage appointments, campaign registrations and their donation history; hospitals manage their own appointments, campaigns, inventory and blood requests. Every resource is hospital- or donor-owned and ownership is checked in the service layer.

## Features and API surface

| Module | What it does | Main endpoints (under `/api/v1`) |
|---|---|---|
| Auth | Separate donor/hospital registration and login, refresh, logout, password change | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/hospital-register`, `/auth/hospital-login` |
| Hospitals | Search and update hospital profiles | `GET /hospitals/search`, `GET /hospitals/:id`, `PATCH /hospitals/:id` |
| Appointments | Book, confirm, cancel, no-show and complete donor appointments | `POST /appointments`, `GET /appointments/my`, `PATCH /appointments/:id/confirm` |
| Campaigns | Create drives, register donors, cancel registrations | `POST /campaigns`, `POST /campaigns/:id/register`, `GET /campaigns` |
| Donations | Record a donation from an appointment or a campaign registration | `POST /donations/appointments/:appointmentId`, `POST /donations/campaigns/:registrationId` |
| Blood units | Hospital inventory, statuses and expiry | `GET /blood-units/inventory`, `PATCH /blood-units/:id/status`, `/:id/expire` |
| Blood requests | Create a request, accept/reject offers, select one offer | `POST /blood-requests`, `POST /blood-requests/:id/accept`, `POST /blood-requests/:id/select-offer/:responseId` |
| Notifications | List, read and delete in-app notifications | `GET /notification`, `PATCH /notification/read-all` |
| Eligibility | Screening rules and donation-interval checks | `GET /eligibility`, `POST /eligibility/screening` |
| Dashboard | Actor-specific summary | `GET /dashboard` |

Cross-cutting endpoints: `GET /health`, `GET /metrics`, `GET /api-docs`.

## Data model

- **Actors:** `User` and `Hospital`, UUID keys, unique email/phone or registration ID.
- **Scheduling:** `Appointment`, `Campaign`, `CampaignRegistration` (unique per donor + campaign), `HealthScreening`.
- **Donation and inventory:** `Donation` links to an appointment or a campaign registration; `BloodUnit` carries component type, collection/expiry dates, volume, location and status.
- **Allocation:** `BloodRequest`, one `BloodRequestResponse` per responding hospital, `BloodTransfer` and `TransferBloodUnit`.
- **Support:** `Notification`, `RefreshToken`, `IdempotencyKey`. Schema and migrations are managed by Prisma 7.

## Core workflows

- Booking enforces one active appointment per donor and checks slot conflicts; confirmation, no-show and completion are explicit status transitions.
- Recording a donation writes the `Donation`, its `BloodUnit` and the source appointment/registration update in one transaction, with an idempotency key to make retries safe.
- Campaign donations reference the donor's registration ID, not the campaign itself; capacity and deduplication are enforced at registration.
- A blood request is open to all hospitals; each responds independently, and selecting one accepted offer reserves units, declines the other offers and creates the transfer.

## Operations

pino logs with request IDs and redacted secrets, `AppError`-based consistent error responses, Prometheus HTTP metrics, Swagger UI, graceful shutdown. `docker compose up` starts API, Postgres, Redis, Prometheus and Grafana from the root file plus per-service files in `docker/`.

## Not in V1

Blood-transfer routes are unmounted; notification delivery providers and cron registration are stubs; rate limiting and secure headers are declared but not wired; business metrics are defined but not incremented; automated tests are not present; the Docker build still needs its Prisma migration step fixed.
