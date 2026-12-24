import { z } from "zod";
import AppError from "../utils/appError.js";

// Routes that take an id but no body still need a format check. Without it an
// invalid id reaches Prisma and becomes an opaque 500 instead of a clear 400.
// Seed data uses deterministic string IDs (e.g. seed-user-01), so accept any
// non-empty string rather than requiring UUID format.
export const validateUuidParam =
  (paramName = "id") =>
  (req, res, next) => {
    const result = z.string().min(1).safeParse(req.params[paramName]);

    if (!result.success) {
      return next(new AppError(`${paramName} must be a valid ID`, 400));
    }

    next();
  };
