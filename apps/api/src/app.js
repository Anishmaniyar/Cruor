import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import rootRouter from "./routes/index.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { logger } from "./utils/logger.js";
import { metricsMiddleware, metricsHandler } from "./metrics.js";
// Swagger documentation setup
const swaggerDocument = require("../swagger.json");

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

const DEFAULT_ALLOWED_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://vital-drops-2-0.vercel.app",
];

const envOrigins = (process.env.CORS_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = [
  ...new Set([...DEFAULT_ALLOWED_ORIGINS, ...envOrigins]),
];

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

      if (allowedOrigins.includes(origin)) return callback(null, true);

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

app.use(express.json());
app.use(cookieParser());

// requestLogger before routes: every request gets requestId + X-Request-ID
// and a single http.request.completed line on finish. Controllers therefore
// never log reads — only state-changing writes log with res.locals.requestId.
app.use(requestLogger);

// ───── Prometheus metrics ─────
app.use(metricsMiddleware);
// Expose /metrics for Prometheus scrape
app.get("/metrics", metricsHandler);

// ───── Swagger UI ─────
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(undefined, {
  swaggerOptions: {
    url: "/api-docs-json",
  },
}));

// Expose /api-docs-json for swagger json endpoint
app.get("/api-docs-json", (_req, res) => {
  res.set("Content-Type", "application/json");
  res.send(require("./swagger.ts").default.apiInfo || {});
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
      },
      "HTTP UNHANDLED ERROR",
    );
  }

  const status = err.status || "error";

  res.status(statusCode).json({
    status: status,
    message: err.message || "Something went wrong internal to the server.",
  });
});

// ───── Swagger UI ─────
app.use("/api-docs", (req, res) => {
  res.sendFile("swagger.json", { root: "./" });
});

// Expose the full OpenAPI spec at /api-docs-json
app.get("/api-docs-json", (_req, res) => {
  res.json(swaggerDocument);
});

export default app;
