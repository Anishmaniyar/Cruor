-- Align the NotificationType enum order with the Prisma schema.
BEGIN;
CREATE TYPE "NotificationType_new" AS ENUM ('APPOINTMENT_BOOKED', 'APPOINTMENT_CANCELLED', 'APPOINTMENT_REMINDER', 'CAMPAIGN_REGISTERED', 'CAMPAIGN_REMINDER', 'DONATION_COMPLETED', 'CERTIFICATE_READY', 'ELIGIBLE_AGAIN', 'ACHIEVEMENT_UNLOCKED', 'EMERGENCY_REQUEST', 'BLOOD_REQUEST_ACCEPTED', 'BLOOD_REQUEST_REJECTED', 'BLOOD_REQUEST_OFFER_SELECTED', 'BLOOD_REQUEST_CANCELLED', 'TRANSFER_DISPATCHED', 'TRANSFER_RECEIVED', 'TRANSFER_COMPLETED', 'BLOOD_TRANSFER_CREATED', 'BLOOD_TRANSFER_DISPATCHED', 'BLOOD_TRANSFER_RECEIVED', 'BLOOD_TRANSFER_COMPLETED', 'BLOOD_TRANSFER_CANCELLED', 'SYSTEM');
ALTER TABLE "notifications" ALTER COLUMN "type" TYPE "NotificationType_new" USING ("type"::text::"NotificationType_new");
ALTER TYPE "NotificationType" RENAME TO "NotificationType_old";
ALTER TYPE "NotificationType_new" RENAME TO "NotificationType";
DROP TYPE "public"."NotificationType_old";
COMMIT;

-- Use the Prisma default name for the request response unique index.
ALTER INDEX "blood_request_responses_blood_request_id_responding_hospital_id" RENAME TO "blood_request_responses_blood_request_id_responding_hospita_key";

-- The unique index on idempotency_keys.key already covers lookups.
DROP INDEX IF EXISTS "idempotency_keys_key_idx";

-- Indexes for frequent lookups and allocation queries.
CREATE INDEX "appointments_hospital_date_idx" ON "appointments"("hospital_id", "appointmentDate");
CREATE INDEX "blood_units_allocation_idx" ON "blood_units"("hospital_id", "bloodGroup", "currentStatus", "expirationDate");
CREATE INDEX "blood_units_hospital_status_idx" ON "blood_units"("hospital_id", "currentStatus");
CREATE INDEX "blood_requests_status_idx" ON "blood_requests"("status");
CREATE INDEX "blood_requests_hospital_status_idx" ON "blood_requests"("requesting_hospital_id", "status");
CREATE INDEX "blood_request_responses_status_idx" ON "blood_request_responses"("status");
CREATE INDEX "blood_transfers_status_idx" ON "blood_transfers"("status");
CREATE INDEX "campaigns_status_date_idx" ON "campaigns"("status", "campaignDate");
CREATE INDEX "notifications_status_idx" ON "notifications"("status");
CREATE INDEX "refresh_tokens_expires_at_idx" ON "refresh_tokens"("expiresAt");
CREATE INDEX "health_screenings_user_id_idx" ON "HealthScreening"("user_id");
CREATE INDEX "health_screenings_appointment_id_idx" ON "HealthScreening"("appointment_id");
CREATE INDEX "transfer_blood_units_blood_unit_id_idx" ON "transfer_blood_units"("blood_unit_id");
