import { rateLimit } from "express-rate-limit";

// The integration tests call login and booking endpoints many times from one
// address. Rate limits stay off in the test environment; production and local
// development keep them on.
const isTest = () => process.env.NODE_ENV === "test";

const limitOptions = {
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: isTest,
};

// Brute-force protection for password endpoints. Successful logins do not
// count, so normal users are not blocked by their own valid sessions.
export const authLimiter = rateLimit({
  ...limitOptions,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: {
    status: "fail",
    message: "Too many authentication attempts. Try again in 15 minutes.",
  },
});

// Registration writes are expensive (bcrypt hashing) and easy to abuse.
export const registrationLimiter = rateLimit({
  ...limitOptions,
  windowMs: 60 * 60 * 1000,
  limit: 20,
  message: {
    status: "fail",
    message: "Too many accounts created from this address. Try again later.",
  },
});

// Password changes and other sensitive authenticated writes.
export const sensitiveWriteLimiter = rateLimit({
  ...limitOptions,
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: {
    status: "fail",
    message: "Too many requests. Try again in 15 minutes.",
  },
});
