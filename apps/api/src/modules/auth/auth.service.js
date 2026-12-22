import * as NotificationService from "../notifications/notification.service.js";
import { NotificationType } from "../notifications/notification.constants.js";
import prisma from "../../db.js";
import * as AuthRepository from "./auth.repository.js";
import { generateAccessToken, generateRefreshToken } from "../../utils/jwt.js";
import {
  ACCESS_TOKEN_TTL_MS,
  REFRESH_TOKEN_TTL_MS,
  getAuthCookieOptions,
  hashRefreshToken,
} from "./auth.utils.js";
import AppError from "../../utils/appError.js";
import bcrypt from "bcrypt";
import { logger } from "../../utils/logger.js";

export const refreshAccessToken = async (req, res, next) => {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) {
    return next(new AppError("Unauthorized", 401));
  }

  const tokenHash = hashRefreshToken(refreshToken);

  // Look up the stored refresh token by its (deterministic) hash.
  const storedToken = await AuthRepository.findRefreshTokenByHashRepo(
    prisma,
    tokenHash,
  );

  if (!storedToken || storedToken.isRevoked) {
    if (storedToken?.isRevoked) {
      await revokeAllRefreshTokensForEntity(
        storedToken.userId,
        storedToken.hospitalId,
      );
    }
    return next(new AppError("Invalid or revoked refresh token", 401));
  }

  if (storedToken.expiresAt && new Date(storedToken.expiresAt) < new Date()) {
    await AuthRepository.revokeRefreshTokenRepo(prisma, storedToken.id);
    return next(new AppError("Refresh token expired", 401));
  }

  // Resolve the owning entity (user or hospital).
  let entity = null;
  if (storedToken.userId) {
    entity = await prisma.user.findUnique({
      where: { id: storedToken.userId },
    });
  } else if (storedToken.hospitalId) {
    entity = await prisma.hospital.findUnique({
      where: { id: storedToken.hospitalId },
    });
  }

  if (!entity) {
    await AuthRepository.revokeRefreshTokenRepo(prisma, storedToken.id);
    return next(new AppError("Account not found", 401));
  }

  // Rotate: revoke the current token.
  await AuthRepository.revokeRefreshTokenRepo(prisma, storedToken.id);

  // Issue a new refresh token and persist its hash.
  const newRefreshToken = generateRefreshToken(entity);
  const newTokenHash = hashRefreshToken(newRefreshToken);

  await AuthRepository.createRefreshTokenRepo(prisma, {
    userId: storedToken.userId ?? null,
    hospitalId: storedToken.hospitalId ?? null,
    tokenHash: newTokenHash,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  // Generate new access token.
  const accessToken = generateAccessToken(entity);

  res.cookie("accessToken", accessToken, getAuthCookieOptions(ACCESS_TOKEN_TTL_MS));

  res.cookie("refreshToken", newRefreshToken, getAuthCookieOptions(REFRESH_TOKEN_TTL_MS));

  logger.info(
    {
      event: "auth.refresh_token_rotated",
      requestId: res.locals.requestId,
      userId: storedToken.userId,
      hospitalId: storedToken.hospitalId,
    },
    "REFRESH TOKEN ROTATED",
  );

  return {
    status: "success",
    message: "Access token refreshed",
    data: { accessToken },
  };
};

export const revokeAllRefreshTokensForEntity = async (userId, hospitalId) => {
  if (userId) {
    await AuthRepository.revokeAllUserRefreshTokensRepo(prisma, userId);
  }
  if (hospitalId) {
    await AuthRepository.revokeAllUserRefreshTokensRepo(prisma, null, hospitalId);
  }
};

export const revokeSessionRefreshTokens = async (req) => {
  const refreshToken = req.cookies?.refreshToken;

  if (refreshToken) {
    const storedToken = await AuthRepository.findRefreshTokenByHashRepo(
      prisma,
      hashRefreshToken(refreshToken),
    );
    if (storedToken) {
      await AuthRepository.revokeRefreshTokenRepo(prisma, storedToken.id);
      await revokeAllRefreshTokensForEntity(
        storedToken.userId,
        storedToken.hospitalId,
      );
    }
  }

  if (req.user?.id) {
    await revokeAllRefreshTokensForEntity(req.user.id, null);
  }
  if (req.hospital?.id) {
    await revokeAllRefreshTokensForEntity(null, req.hospital.id);
  }
};

export const logoutUser = async (req, res, next) => {
  await revokeSessionRefreshTokens(req);

  res.clearCookie("accessToken", getAuthCookieOptions());
  res.clearCookie("refreshToken", getAuthCookieOptions());

  logger.info(
    {
      event: "auth.user_logout",
      requestId: res.locals.requestId,
      userId: req.user?.id,
    },
    "USER LOGGED OUT",
  );

  return res.status(200).json({
    status: "success",
    message: "User logged out successfully",
  });
};

export const logoutHospital = async (req, res, next) => {
  await revokeSessionRefreshTokens(req);

  res.clearCookie("accessToken", getAuthCookieOptions());
  res.clearCookie("refreshToken", getAuthCookieOptions());

  logger.info(
    {
      event: "auth.hospital_logout",
      requestId: res.locals.requestId,
      hospitalId: req.hospital?.id,
    },
    "HOSPITAL LOGGED OUT",
  );

  return res.status(200).json({
    status: "success",
    message: "Hospital logged out successfully",
  });
};
