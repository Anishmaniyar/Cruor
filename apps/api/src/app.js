import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { allowedOrigins, isAllowedOrigin } from "./config/cors.js";
import { csrfGuard } from "./middleware/csrfGuard.js";
import rootRouter from "./routes/index.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { logger } from "./utils/logger.js";
import { metricsMiddleware, metricsHandler } from "./metrics.js";
import swaggerUi from "swagger-ui-express";
import { openapiSpec } from "./docs/openapi.js";

const app = express();

// Express generates ETags by default, so repeated GETs return "304 Not Modified".
// For an authenticated JSON API that is actively unhelpful: it clutters the
// deployment logs with 304s (making real failures hard to spot) and lets the
// browser serve a stale appointment/campaign list straight after a mutation.
app.set("etag", false);

/* ────────────────────────────────────────────────────────────────────────────
 * CORS
 *
 * Origins come from the CORS_ORIGINS env var (comma separated) so a new
 * deployment URL does not require a code change. The defaults below keep local
 * development and the current production frontend working.
 * ──────────────────────────────────────────────────────────────────────────── */

logger.info(
  { event: "cors.allowed_origins", origins: allowedOrigins },
  "CORS ALLOWED ORIGINS",
);

app.use(
  cors({
    origin(origin, callback) {
      // Requests with no Origin header (curl, Render health checks, server-to-
      // server calls) are not browser cross-origin requests, so allow them.
      if (!origin) return callback(null, true);

      if (isAllowedOrigin(origin)) return callback(null, true);

      logger.warn(
        {
          event: "cors.blocked_origin",
          origin,
          allowedOrigins,
        },
        "CORS BLOCKED ORIGIN",
      );

      // Reject by omitting the headers rather than throwing, so the request
      // still produces a normal logged response instead of a 500.
      return callback(null, false);
    },
    credentials: true,
  }),
);

// Security headers. CSP is off only because the bundled Swagger UI uses
// inline scripts; the JSON API itself does not serve HTML.
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }),
);

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

// requestLogger before routes: every request gets requestId + X-Request-ID
// and a single http.request.completed line on finish. Controllers therefore
// never log reads — only state-changing writes log with res.locals.requestId.
app.use(requestLogger);

// Cookie-authenticated writes must come from an allowed frontend origin.
app.use(csrfGuard);

// ───── Prometheus metrics ─────
app.use(metricsMiddleware);
// Expose /metrics for Prometheus scrape
app.get("/metrics", metricsHandler);

// ───── Swagger UI ─────
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapiSpec));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openapiSpec));

// Expose OpenAPI JSON endpoint
app.get("/api/openapi.json", (_req, res) => {
  res.json(openapiSpec);
});

// Backward-compatible JSON endpoint
app.get("/api-docs-json", (_req, res) => {
  res.json(openapiSpec);
});

// Never let the browser cache API responses.
app.use("/api/v1", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

app.use("/api/v1", rootRouter);

app.use((req, res, next) => {
  res.status(404).json({
    status: "fail",
    message: `Can't find ${req.originalUrl} on this server!`,
  });
});

app.use((err, req, res, next) => {
  const requestId = res.locals.requestId;
  const statusCode = err.statusCode || 500;

  if (err.isOperational || statusCode < 500) {
    logger.warn(
      {
        event: "http.operational_error",
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode,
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
        statusCode,
        error: err,
        // Pino serializes Error objects to {}, so keep the readable message.
        errorMessage: err.message,
        errorStack: err.stack,
      },
      "HTTP UNHANDLED ERROR",
    );
  }

  const status = err.status || "error";
  const isInternalError = statusCode >= 500;

  // Never expose raw internal errors (Prisma, database, stack traces) to
  // clients. Operational 4xx errors keep their descriptive message.
  res.status(statusCode).json({
    status: status,
    message: isInternalError
      ? "Something went wrong internal to the server."
      : err.message,
    ...(requestId ? { requestId } : {}),
  });
});

export default app;
