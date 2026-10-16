import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"])
    .default("info"),
  PORT: z.coerce.number().int().positive().default(3000),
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
