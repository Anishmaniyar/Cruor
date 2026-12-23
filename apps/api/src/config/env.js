import "dotenv/config";
import { z } from "zod";

const isProduction = process.env.NODE_ENV === "production";

// Credentials are optional outside production so tests and local development
// can start with the test values. In production a missing value stops the
// process at boot instead of failing on the first request.
const productionSecret = (name, minLength) =>
  isProduction
    ? z
        .string({ required_error: `${name} is required in production` })
        .min(minLength, `${name} must be at least ${minLength} characters`)
    : z.string().min(1).optional();

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"])
    .default("info"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: isProduction
    ? z
        .string({ required_error: "DATABASE_URL is required in production" })
        .refine(
          (value) => value.startsWith("postgresql://") || value.startsWith("postgres://"),
          "DATABASE_URL must be a PostgreSQL connection string",
        )
    : z.string().optional(),
  DIRECT_URL: isProduction
    ? z
        .string({ required_error: "DIRECT_URL is required in production" })
        .refine(
          (value) => value.startsWith("postgresql://") || value.startsWith("postgres://"),
          "DIRECT_URL must be a PostgreSQL connection string",
        )
    : z.string().optional(),
  DATABASE_ADAPTER: z.enum(["neon", "pg"]).default("neon"),
  ACCESS_TOKEN_SECRET: productionSecret("ACCESS_TOKEN_SECRET", 32),
  REFRESH_TOKEN_SECRET: productionSecret("REFRESH_TOKEN_SECRET", 32),
  // Optional. The code has a safe default list when this is not set.
  CORS_ORIGINS: z
    .string()
    .optional()
    .refine(
      (value) => !value?.split(",").some((origin) => origin.trim() === "*"),
      "CORS_ORIGINS must list exact origins, not *",
    ),
  REDIS_ENABLED: z.enum(["true", "false"]).default("false"),
  REDIS_HOST: z.string().optional(),
  REDIS_PORT: z.coerce.number().int().positive().max(65535).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // ONLY place console.error is allowed: logger imports this config,
  // so it cannot log its own validation failure.
  console.error(
    "[fatal] Invalid environment variables:",
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}

export const config = Object.freeze({
  env: parsed.data.NODE_ENV,
  level: parsed.data.LOG_LEVEL,
  server: Object.freeze({ port: parsed.data.PORT }),
});
