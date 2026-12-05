import * as NotificationService from "../notifications/notification.service.js";
import { NotificationType } from "../notifications/notification.constants.js";
import prisma from "../../db.js";
import * as AuthRepository from "./auth.repository.js";
import { generateAccessToken, generateRefreshToken } from "../../utils/jwt.js";
import AppError from "../../utils/appError.js";
import bcrypt from "bcrypt";
import { logger } from "../../utils/logger.js";

export const refreshAccessToken = async (req, res, next) => {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) {
    return next(new AppError("Unauthorized", 401));
  }

  // 1. Hash the incoming refresh token for database lookup
  const tokenHash = await bcrypt.hash(refreshToken, 10);

  // 2. Find the active refresh token in the database
  const storedToken = await AuthRepository.findActiveRefreshTokenRepo(
    prisma,
    req.user ? req.user.id : null,
    req.hospital ? req.hospital.id : null,
  );

  if (!storedToken || storedToken.tokenHash !== tokenHash) {
    // Token not found or hash mismatch -> potential reuse or invalid token
    return next(new AppError("Invalid or revoked refresh token", 401));
  }

  // 3. Detect reuse: if token was already used recently, reject
  // (We allow the rotation, but mark the old one as revoked)

  // 4. Revoke the current token (it's being rotated)
  await AuthRepository.revokeRefreshTokenRepo(prisma, storedToken.id);

  // 5. Create a new refresh token
  const user = await prisma.user.findUnique({
    where: { id: storedToken.userId },
    include: {
      hospital: storedToken.hospitalId
        ? { where: { id: storedToken.hospitalId } }
        : undefined,
    },
  });

  if (!user) {
    return next(new AppError("User not found", 401));
  }

  const newRefreshToken = generateRefreshToken(user);
  const newTokenHash = await bcrypt.hash(newRefreshToken, 10);

  // 6. Store the new refresh token
  await AuthRepository.createRefreshTokenRepo(prisma, {
    userId: user.id,
    hospitalId: user.hospital?.id || storedToken.hospitalId,
    tokenHash: newTokenHash,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
  });

  // 7. Generate new access token
  const accessToken = generateAccessToken(user);

  // 8. Set secure httpOnly cookies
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
      requestId: req.reslocals?.requestId,
      userId: user.id,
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
  // Revoke all refresh tokens for this user/hospital
  if (req.user) {
    await AuthRepository.revokeAllUserRefreshTokensRepo(prisma, req.user.id);
  }
  if (req.hospital) {
    await AuthRepository.revokeAllUserRefreshTokensRepo(prisma, null, req.hospital.id);
  }

  // Clear cookies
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
  });

  return res.status(200).json({
    status: "success",
    message: "User logged out successfully",
  });
};

export const logoutHospital = async (req, res, next) => {
  // Revoke all refresh tokens for this hospital
  await AuthRepository.revokeAllUserRefreshTokensRepo(prisma, null, req.hospital.id);

  // Clear cookies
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
      hospitalId: req.hospital.id,
    },
    "HOSPITAL LOGGED OUT",
  );

  return res.status(200).json({
    status: "success",
    message: "Hospital logged out successfully",
  });
};