import jwt from "jsonwebtoken";
import AppError from "../../utils/appError.js";
import asyncHandler from "../../utils/asyncHandler.js";
import prisma from "../../db.js";
import { logger } from "../../utils/logger.js";

export const verifyUser = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : req.cookies?.accessToken;

  if (!token) {
    // Logged so a 401 on a deployed request explains itself. The token itself
    // is never logged - only the fact that one was missing/unusable.
    logger.warn(
      {
        event: "auth.unauthorized",
        requestId: res.locals.requestId,
        method: req.method,
        path: req.originalUrl,
        reason: "missing_access_token",
      },
      "AUTH UNAUTHORIZED",
    );
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    // Add try-catch here too!
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);

    const currentUser = await prisma.user.findUnique({
      where: { id: decoded.id },
    });

    if (!currentUser) {
      logger.warn(
        {
          event: "auth.unauthorized",
          requestId: res.locals.requestId,
          method: req.method,
          path: req.originalUrl,
          reason: "user_deleted",
        },
        "AUTH UNAUTHORIZED",
      );
      return res.status(401).json({ message: "User no longer exists" });
    }

    if (currentUser.role !== "USER") {
      logger.warn(
        {
          event: "auth.forbidden",
          requestId: res.locals.requestId,
          method: req.method,
          path: req.originalUrl,
          reason: "invalid_user_role",
        },
        "AUTH FORBIDDEN",
      );
      return res.status(403).json({ message: "Forbidden: invalid user role" });
    }

    req.user = currentUser;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      logger.warn(
        {
          event: "auth.unauthorized",
          requestId: res.locals.requestId,
          method: req.method,
          path: req.originalUrl,
          reason: "token_expired",
        },
        "AUTH UNAUTHORIZED",
      );
      return res.status(401).json({ message: "Unauthorized: Token expired" });
    }
    logger.warn(
      {
        event: "auth.unauthorized",
        requestId: res.locals.requestId,
        method: req.method,
        path: req.originalUrl,
        reason: "invalid_token",
      },
      "AUTH UNAUTHORIZED",
    );
    return res.status(401).json({ message: "Unauthorized: Invalid token" });
  }
};
