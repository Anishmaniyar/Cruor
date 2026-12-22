import crypto from "crypto";

export const hashRefreshToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const ACCESS_TOKEN_TTL_MS = 15 * 60 * 1000;

export const getAuthCookieOptions = (maxAge) => {
  const isSecureContext =
    process.env.NODE_ENV === "production" ||
    process.env.COOKIE_SECURE === "true";

  return {
    httpOnly: true,
    secure: isSecureContext,
    // The frontend and API are on different sites in production, so the
    // cookie must be SameSite=None. csrfGuard compensates with an Origin
    // allow-list check on every cookie-authenticated write.
    sameSite: isSecureContext ? "none" : "lax",
    path: "/",
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
};
