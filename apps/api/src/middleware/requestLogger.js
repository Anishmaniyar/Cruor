import { randomUUID } from "node:crypto";
import { logger } from "../utils/logger.js";

export function requestLogger(req, res, next) {
  const start = Date.now();
  const requestId = randomUUID();
  req.requestId = requestId;
  res.locals.requestId = requestId;
  res.setHeader("X-Request-ID", requestId);

  res.on("finish", () => {
    const logPayload = {
      event: "http.request.completed",
      requestId,
      method: req.method,
      path: req.originalUrl ?? req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
    };

    if (res.statusCode >= 500)
      logger.error(logPayload, "HTTP REQUEST FAILED");
    else if (res.statusCode >= 400)
      logger.warn(logPayload, "HTTP REQUEST CLIENT ERROR");
    else logger.info(logPayload, "HTTP REQUEST COMPLETED");
  });

  next();
}
