import { isAllowedOrigin } from "../config/cors.js";
import { logger } from "../utils/logger.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function requestOrigin(req) {
  if (req.headers.origin) return req.headers.origin;

  const referer = req.headers.referer;
  if (!referer) return null;

  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

// Cookies are sent automatically by the browser, so a cross-site form can
// forge a state-changing request. Bearer tokens are not sent automatically and
// do not need this check. For cookie-authenticated writes we require an Origin
// (or Referer) that matches the allowed frontend list.
export function csrfGuard(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.headers.authorization) return next();

  const usesCookies = Boolean(req.cookies?.accessToken || req.cookies?.refreshToken);
  if (!usesCookies) return next();

  const origin = requestOrigin(req);

  if (!origin || !isAllowedOrigin(origin)) {
    logger.warn(
      {
        event: "csrf.blocked",
        requestId: res.locals.requestId,
        method: req.method,
        path: req.originalUrl,
        origin: origin ?? "missing",
      },
      "CSRF BLOCKED",
    );

    return res.status(403).json({
      status: "fail",
      message: "Request blocked: invalid or missing origin.",
    });
  }

  next();
}
