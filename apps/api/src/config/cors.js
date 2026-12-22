// Shared CORS origin list. The CSRF guard uses the same list, so a browser
// origin that can read responses is also the only origin that can send
// cookie-authenticated state-changing requests.

const DEFAULT_ALLOWED_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://vital-drops-2-0.vercel.app",
];

const envOrigins = (process.env.CORS_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

export const allowedOrigins = [
  ...new Set([...DEFAULT_ALLOWED_ORIGINS, ...envOrigins]),
];

export function isAllowedOrigin(origin) {
  return allowedOrigins.includes(origin);
}
