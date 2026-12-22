import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// Test database client. Connects DIRECTLY to PostgreSQL (postgresql:// driver)
// instead of the Neon serverless adapter used by src/db.js. This lets the
// integration suite run against a local/container test database without
// requiring a Neon endpoint. It is a real PrismaClient against a real DB -
// Prisma is NOT mocked in integration tests.
if (!process.env.TEST_DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL is required for integration tests");
}

// Integration tests always use the dedicated test database, never the
// production database from DATABASE_URL.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const adapter = new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL });
export const testDb = new PrismaClient({ adapter });

// Connect to the test database (migrations must already be applied by the test
// runner setup, e.g. prisma migrate deploy against TEST_DATABASE_URL).
export async function connectTestDb() {
  await testDb.$connect();
}

export async function disconnectTestDb() {
  await testDb.$disconnect();
}

// Remove every row from every table while keeping the schema intact. Runs
// before each test file / test to keep tests deterministic and isolated.
// A single PL/pgSQL block truncates every public table with CASCADE on one
// connection, avoiding FK ordering issues. Retries on PostgreSQL deadlock
// (40P01) / serialisation (40001) failures because multiple Vitest forks
// truncate concurrently.
export async function cleanDb() {
  const truncate = () =>
    testDb.$executeRawUnsafe(`
      DO $$
      DECLARE r RECORD;
      BEGIN
        FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations') LOOP
          EXECUTE format('TRUNCATE TABLE public.%I RESTART IDENTITY CASCADE', r.tablename);
        END LOOP;
      END $$;
    `);

  let lastError;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await truncate();
      return;
    } catch (error) {
      lastError = error;
      const code = error && error.code ? error.code : undefined;
      if (code !== "40P01" && code !== "40001") {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
    }
  }
  throw lastError;
}
