import promClient from "prom-client";

// Register GC metric for Node.js
const collectDefaultMetrics = promClient.collectDefaultMetrics;
collectDefaultMetrics({ timeout: 5000, gcDurationBuckets: [0, 0.001, 0.01, 0.1, 0.5, 1] });

// ──────────────────────────────────────────────────────────────────────
// Request counter & duration
// ──────────────────────────────────────────────────────────────────────
export const requestCounter = new promClient.Counter({
  name: "cruor_http_requests_total",
  help: "Total number of HTTP requests received",
  labelNames: ["method", "route", "status_code"],
});

export const requestDuration = new promClient.Histogram({
  name: "cruor_http_request_duration_seconds",
  help: "Duration of HTTP requests in seconds",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2.5, 5, 10],
});

// ──────────────────────────────────────────────────────────────────────
// Active requests gauge
// ──────────────────────────────────────────────────────────────────────
export const activeRequests = new promClient.Gauge({
  name: "cruor_http_requests_in_progress",
  help: "Number of HTTP requests currently being processed",
  labelNames: ["method", "route"],
});

// ──────────────────────────────────────────────────────────────────────
// Business metrics
// ──────────────────────────────────────────────────────────────────────
export const bloodUnitStatusGauge = new promClient.Gauge({
  name: "cruor_blood_units_by_status",
  help: "Blood unit count by current status",
  labelNames: ["status"],
});

export const donationCountTotal = new promClient.Counter({
  name: "cruor_donations_total",
  help: "Total number of donations recorded",
});

export const transferCountTotal = new promClient.Counter({
  name: "cruor_blood_transfers_total",
  help: "Total number of blood transfers created",
});

export const notificationSentTotal = new promClient.Counter({
  name: "cruor_notifications_sent_total",
  help: "Total number of notifications sent",
});

export const notificationFailedTotal = new promClient.Counter({
  name: "cruor_notifications_failed_total",
  help: "Total number of notification deliveries failed",
});

// ──────────────────────────────────────────────────────────────────────
// Express middleware: instrument each request
// ──────────────────────────────────────────────────────────────────────
export const metricsMiddleware = async (req, res, next) => {
  const start = Date.now();
  const route = req.router ? req.router.path || req.path : req.path;

  // Increment active requests
  activeRequests.labels(req.method, route).inc();

  // Patch res.finish to record metrics when request completes
  const originalFinish = res.finish;
  res.finish = () => {
    const duration = (Date.now() - start) / 1000;
    const statusCode = res.statusCode;

    requestCounter.labels(req.method, route, statusCode).inc();
    requestDuration.labels(req.method, route, statusCode).observe(duration);

    // Rest original finish (it's already patched but we need the original)
    // finish is a function, so just continuing is fine
    originalFinish.call(res);
  };

  next();
};

// ──────────────────────────────────────────────────────────────────────
// Prometheus metrics endpoint
// ──────────────────────────────────────────────────────────────────────
export const metricsHandler = async (req, res) => {
  res.set("Content-Type", promClient.contentType);
  res.end(promClient.register.metrics());
};

export default { requestCounter, requestDuration, activeRequests, bloodUnitStatusGauge, donationCountTotal, transferCountTotal, notificationSentTotal, notificationFailedTotal, metricsMiddleware, metricsHandler };