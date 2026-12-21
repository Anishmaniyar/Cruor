export const BASE_URL = (__ENV.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
export const AUTH_TOKEN = __ENV.LOAD_AUTH_TOKEN || "";

export const ENDPOINTS = [
  { name: "health", path: "/api/v1/health", weight: 5, accept: "application/json" },
  { name: "hospitals", path: "/api/v1/hospitals", weight: 3, accept: "application/json" },
  { name: "openapi", path: "/api/openapi.json", weight: 1, accept: "application/json" },
  { name: "metrics", path: "/metrics", weight: 1, accept: "text/plain" },
];

const positiveNumber = (key, fallback) => {
  const value = Number(__ENV[key]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

export const envString = (key, fallback) => __ENV[key] || fallback;
export const envNumber = positiveNumber;

export function thresholds({ p95 = 1000, p99 = 2000, errorRate = 0.01, checkRate = 0.99 } = {}) {
  return {
    http_req_failed: [`rate<${errorRate}`],
    http_req_duration: [`p(95)<${p95}`, `p(99)<${p99}`],
    checks: [`rate>${checkRate}`],
  };
}

export function pickEndpoint() {
  const totalWeight = ENDPOINTS.reduce((total, endpoint) => total + endpoint.weight, 0);
  let target = Math.random() * totalWeight;

  for (const endpoint of ENDPOINTS) {
    target -= endpoint.weight;
    if (target <= 0) return endpoint;
  }

  return ENDPOINTS[0];
}

export function requestHeaders(endpoint) {
  const headers = { Accept: endpoint.accept || "application/json" };
  if (AUTH_TOKEN) headers.Authorization = `Bearer ${AUTH_TOKEN}`;
  return headers;
}
