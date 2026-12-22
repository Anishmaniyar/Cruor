// NOTE: this must be the named `Router` export. The default export is the
// express() function itself, so `Router()` would build a whole nested sub-app
// with its own default settings - including `etag: 'weak'`, which re-enabled
// ETags/304s even after app.set("etag", false).
import { Router } from "express";

import authRoutes from "../modules/auth/auth.routes.js";
import userRoutes from "../modules/users/user.routes.js";
import hospitalRoutes from "../modules/hospital/hospital.routes.js";
import appointmentRoutes from "../modules/appointments/appointment.routes.js";
import campaignRoutes from "../modules/campaign/campaign.routes.js";
import donationRoutes from "../modules/donations/donation.routes.js";
import bloodUnitRoutes from "../modules/blood-units/bloodUnit.routes.js";
import bloodRequestRoutes from "../modules/blood-request/bloodRequest.routes.js";
import bloodTransferRoutes from "../modules/blood-transfer/bloodTransfer.routes.js";
import notificationRoutes from "../modules/notifications/notification.routes.js";
import eligibilityRoutes from "../modules/eligibility/eligibility.routes.js";
import dashboardRoutes from "../modules/dashboard/dashboard.routes.js";
import { getHospitalDashboard } from "../modules/dashboard/hospitalDashboard.controller.js";
import { verifyHospital } from "../middleware/authorize.js";
import prisma from "../db.js";
import { isRedisEnabled } from "../config/redis.js";
import { logger } from "../utils/logger.js";

const rootRouter = Router();

// Unauthenticated, dependency-free liveness probe.
// Use it to confirm from a browser that the deployed API is reachable at
// https://<backend-host>/api/v1/health - if this does not respond, requests
// are not reaching this service at all and nothing will appear in the logs.
rootRouter.get("/health", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Backend is reachable",
    timestamp: new Date().toISOString(),
  });
});

// Readiness probe: the API can serve traffic only when the database answers.
// Redis is optional, so its state is reported but does not fail the check.
rootRouter.get("/health/ready", async (req, res) => {
  const startedAt = Date.now();
  let timer;

  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("database check timed out")),
          2000,
        );
      }),
    ]);
    clearTimeout(timer);

    return res.status(200).json({
      status: "success",
      message: "Application is ready",
      checks: {
        database: "up",
        redis: isRedisEnabled ? "enabled" : "disabled",
      },
      latencyMs: Date.now() - startedAt,
      uptimeSeconds: Math.round(process.uptime()),
    });
  } catch (error) {
    clearTimeout(timer);
    logger.error(
      { event: "health.readiness_failed", errorMessage: error.message },
      "READINESS CHECK FAILED",
    );

    return res.status(503).json({
      status: "fail",
      message: "Application is not ready",
      checks: { database: "down", redis: isRedisEnabled ? "enabled" : "disabled" },
    });
  }
});

rootRouter.use("/auth", authRoutes);
rootRouter.use("/users", userRoutes);
rootRouter.use("/user", userRoutes);
rootRouter.use("/donors", userRoutes);
rootRouter.use("/donor", userRoutes);
rootRouter.use("/hospitals", hospitalRoutes);
rootRouter.use("/appointments", appointmentRoutes);
rootRouter.use("/campaigns", campaignRoutes);
rootRouter.use("/donations", donationRoutes);
rootRouter.use("/blood-units", bloodUnitRoutes);
rootRouter.use("/blood-requests", bloodRequestRoutes);
rootRouter.use("/blood-transfers", bloodTransferRoutes);
rootRouter.use("/notification", notificationRoutes);
rootRouter.use("/notifications", notificationRoutes);
rootRouter.use("/eligibility", eligibilityRoutes);
rootRouter.use("/dashboard", dashboardRoutes);
rootRouter.get("/hospital/dashboard", verifyHospital, getHospitalDashboard);
rootRouter.use("/donors/dashboard", dashboardRoutes);
rootRouter.use("/donor/dashboard", dashboardRoutes);
rootRouter.use("/users/dashboard", dashboardRoutes);
rootRouter.use("/user/dashboard", dashboardRoutes);

export default rootRouter;
