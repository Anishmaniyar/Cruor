-- Add missing NotificationType enum values so the database enum matches
-- schema.prisma. The notification service persists these type values, but the
-- earlier migration created NotificationType with 'BLOOD_REQUEST_APPROVED'
-- instead of 'BLOOD_REQUEST_ACCEPTED' and omitted 'BLOOD_REQUEST_OFFER_SELECTED'
-- and 'BLOOD_REQUEST_CANCELLED'. These ADD VALUE statements are additive and
-- do not affect existing rows.
ALTER TYPE "public"."NotificationType" ADD VALUE 'BLOOD_REQUEST_ACCEPTED';
ALTER TYPE "public"."NotificationType" ADD VALUE 'BLOOD_REQUEST_OFFER_SELECTED';
ALTER TYPE "public"."NotificationType" ADD VALUE 'BLOOD_REQUEST_CANCELLED';
