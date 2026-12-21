import promClient from "prom-client";

const { Counter, Histogram, Gauge, collectDefaultMetrics, register, contentType } = promClient;

// Register GC metric for Node.js. Ignore if already registered: the default
// prom-client registry is shared when the metrics module is loaded more than
// once in the same process (e.g. once per integration test file).
try {
  collectDefaultMetrics({ timeout: 5000, gcDurationBuckets: [0, 0.001, 0.01, 0.1, 0.5, 1] });
} catch {
  // Default metrics are non-essential; ignore if already registered.
}

// Create a metric, or return the already-registered one when this module is
// loaded multiple times in the same process (shared prom-client registry).
// This keeps the app importable in every test file without crashing on
// duplicate metric registration.
const createOrGet = (name, factory) => {
  try {
    return factory();
  } catch {
    return register.getSingleMetric(name);
  }
};

// ──────────────────────────────────────────────────────────────────────
// Request counter & duration
// ──────────────────────────────────────────────────────────────────────
export const requestCounter = createOrGet(
  "cruor_http_requests_total",
  () =>
    new Counter({
      name: "cruor_http_requests_total",
      help: "Total number of HTTP requests received",
      labelNames: ["method", "route", "status_code"],
    }),
);

export const requestDuration = createOrGet(
  "cruor_http_request_duration_seconds",
  () =>
    new Histogram({
      name: "cruor_http_request_duration_seconds",
      help: "Duration of HTTP requests in seconds",
      labelNames: ["method", "route", "status_code"],
      buckets: [0.01, 0.05, 0.1, 0.5, 1, 2.5, 5, 10],
    }),
);

// ──────────────────────────────────────────────────────────────────────
// Active requests gauge
// ──────────────────────────────────────────────────────────────────────
export const activeRequests = createOrGet(
  "cruor_http_requests_in_progress",
  () =>
    new Gauge({
      name: "cruor_http_requests_in_progress",
      help: "Number of HTTP requests currently being processed",
      labelNames: ["method", "route"],
    }),
);

// ──────────────────────────────────────────────────────────────────────
// Business metrics
// ──────────────────────────────────────────────────────────────────────
export const bloodUnitStatusGauge = createOrGet(
  "cruor_blood_units_by_status",
  () =>
    new Gauge({
      name: "cruor_blood_units_by_status",
      help: "Blood unit count by current status",
      labelNames: ["status"],
    }),
);

export const donationCountTotal = createOrGet(
  "cruor_donations_total",
  () => new Counter({ name: "cruor_donations_total", help: "Total number of donations recorded" }),
);

export const transferCountTotal = createOrGet(
  "cruor_blood_transfers_total",
  () => new Counter({ name: "cruor_blood_transfers_total", help: "Total number of blood transfers created" }),
);

export const notificationSentTotal = createOrGet(
  "cruor_notifications_sent_total",
  () => new Counter({ name: "cruor_notifications_sent_total", help: "Total number of notifications sent" }),
);

export const notificationFailedTotal = createOrGet(
  "cruor_notifications_failed_total",
  () => new Counter({ name: "cruor_notifications_failed_total", help: "Total number of notification deliveries failed" }),
);

// ──────────────────────────────────────────────────────────────────────
// Express middleware: instrument each request
// ──────────────────────────────────────────────────────────────────────
export const metricsMiddleware = async (req, res, next) => {
  const start = Date.now();
  const route = req.router ? req.router.path || req.path : req.path;

  // Increment active requests
  activeRequests.labels(req.method, route).inc();

  res.once("finish", () => {
    const duration = (Date.now() - start) / 1000;
    const statusCode = res.statusCode;

    activeRequests.labels(req.method, route).dec();
    requestCounter.labels(req.method, route, statusCode).inc();
    requestDuration.labels(req.method, route, statusCode).observe(duration);
  });

  next();
};

// ──────────────────────────────────────────────────────────────────────
// Prometheus metrics endpoint
// ──────────────────────────────────────────────────────────────────────
export const metricsHandler = async (req, res) => {
  res.set("Content-Type", register.contentType || contentType || "text/plain; version=0.0.4; charset=utf-8");
  res.end(await register.metrics());
};

// ──────────────────────────────────────────────────────────────────────
// Default export
// ──────────────────────────────────────────────────────────────────────
export default {
  requestCounter,
  requestDuration,
  activeRequests,
  bloodUnitStatusGauge,
  donationCountTotal,
  transferCountTotal,
  notificationSentTotal,
  notificationFailedTotal,
  metricsMiddleware,
  metricsHandler,
};
