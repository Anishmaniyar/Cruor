-- Rename the misspelled 'recentTatto' column to 'recentTattoo' so the database
-- column matches the 'recentTattoo' field defined in schema.prisma and used by
-- the application. This only renames the column; existing rows are preserved.
ALTER TABLE "public"."HealthScreening" RENAME COLUMN "recentTatto" TO "recentTattoo";
