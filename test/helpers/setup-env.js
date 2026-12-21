process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "silent";
process.env.PORT = "3000";
process.env.TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  "postgresql://cruor:testpass123@localhost:54330/cruor_test";
process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
process.env.ACCESS_TOKEN_EXPIRES_IN = "15m";
process.env.REFRESH_TOKEN_EXPIRES_IN = "7d";
process.env.REDIS_HOST = "127.0.0.1";
process.env.REDIS_PORT = "6380";
