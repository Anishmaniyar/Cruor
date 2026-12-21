-- Add the missing BLOOD_TRANSFER_* values to the NotificationType enum so the
-- database matches schema.prisma. The earlier migration created TRANSFER_*
-- names, but the application uses BLOOD_TRANSFER_* values. These ADD VALUE
-- statements are additive and do not affect existing rows.
ALTER TYPE "public"."NotificationType" ADD VALUE 'BLOOD_TRANSFER_DISPATCHED';
ALTER TYPE "public"."NotificationType" ADD VALUE 'BLOOD_TRANSFER_RECEIVED';
ALTER TYPE "public"."NotificationType" ADD VALUE 'BLOOD_TRANSFER_COMPLETED';
ALTER TYPE "public"."NotificationType" ADD VALUE 'BLOOD_TRANSFER_CANCELLED';
