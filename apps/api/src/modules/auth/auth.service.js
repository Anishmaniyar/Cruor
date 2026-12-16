import * as NotificationService from "../notifications/notification.service.js";
import { NotificationType } from "../notifications/notification.constants.js";
import prisma from "../../db.js";
import * as AuthRepository from "./auth.repository.js";
import { generateAccessToken, generateRefreshToken } from "../../utils/jwt.js";
import { hashRefreshToken } from "./auth.utils.js";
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

  res.cookie("accessToken", accessToken, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    maxAge: 15 * 60 * 1000,
  });

  res.cookie("refreshToken", newRefreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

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

export const logoutUser = async (req, res, next) => {
  if (req.user) {
    await AuthRepository.revokeAllUserRefreshTokensRepo(prisma, req.user.id);
  }
  if (req.hospital) {
    await AuthRepository.revokeAllUserRefreshTokensRepo(prisma, null, req.hospital.id);
  }

  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: true,
    sameSite: "none",
  });

  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: true,
    sameSite: "none",
  });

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
  if (req.hospital) {
    await AuthRepository.revokeAllUserRefreshTokensRepo(prisma, null, req.hospital.id);
  }

  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: true,
    sameSite: "none",
  });

  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: true,
    sameSite: "none",
  });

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
