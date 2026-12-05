/**
 * Vitest test setup for Cruor backend
 * Configures Prisma client for testing with isolated test database
 */

import { PrismaClient } from "@prisma/client";

// Override the log level for test environment
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: ["error", "warn"],
});

// Connect to test database (Neon)
if (process.env.NODE_ENV !== "test") {
  prisma.$connect();
}

// Singleton pattern for test environment
if (process.env.NODE_ENV === "test") {
  globalForPrisma.prisma = prisma;
}

afterAll(async () => {
  await prisma.$disconnect();
});