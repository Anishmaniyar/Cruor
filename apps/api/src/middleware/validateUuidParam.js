import { z } from "zod";
import AppError from "../utils/appError.js";

// Routes that take an id but no body still need a format check. Without it an
// invalid id reaches Prisma and becomes an opaque 500 instead of a clear 400.
export const validateUuidParam =
  (paramName = "id") =>
  (req, res, next) => {
    const result = z.string().uuid().safeParse(req.params[paramName]);

    if (!result.success) {
      return next(new AppError(`${paramName} must be a valid UUID`, 400));
    }

    next();
  };
