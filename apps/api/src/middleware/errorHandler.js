// middleware/errorHandler.js
import { logger } from "../utils/logger.js";

export const errorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || "error";

  const requestId = res.locals.requestId;

  if (err.isOperational || err.statusCode < 500) {
    logger.warn(
      {
        event: "http.operational_error",
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: err.statusCode,
        error: err.message,
      },
      "HTTP OPERATIONAL ERROR",
    );
  } else {
    logger.error(
      {
        event: "http.unhandled_error",
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: err.statusCode,
        error: err,
      },
      "HTTP UNHANDLED ERROR",
    );
  }

  const isInternalError = err.statusCode >= 500;

  res.status(err.statusCode).json({
    status: err.status,
    // Never expose internal 5xx details (database or stack information).
    message: isInternalError
      ? "Something went wrong internal to the server."
      : err.message,
    stack: process.env.NODE_ENV === "production" ? null : err.stack,
  });
};
