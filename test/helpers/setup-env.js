process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = process.env.LOG_LEVEL || "silent";
process.env.PORT = "3000";
const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ||
  "postgresql://cruor:testpass123@localhost:54330/cruor_test";

// Safety guard: never run integration tests against a production database.
// The suite truncates every table before each test.
const parsedTestUrl = new URL(testDatabaseUrl);
if (
  parsedTestUrl.hostname.includes("neon.tech") ||
  !/test/i.test(parsedTestUrl.pathname)
) {
  throw new Error(
    "Refusing to run tests: TEST_DATABASE_URL must point to a dedicated test database.",
  );
}

process.env.TEST_DATABASE_URL = testDatabaseUrl;
// src modules may read DATABASE_URL directly, so force it to the test database.
process.env.DATABASE_URL = testDatabaseUrl;
process.env.DIRECT_URL = testDatabaseUrl;
process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
process.env.ACCESS_TOKEN_EXPIRES_IN = "15m";
process.env.REFRESH_TOKEN_EXPIRES_IN = "7d";
process.env.REDIS_HOST = "127.0.0.1";
process.env.REDIS_PORT = "6380";
