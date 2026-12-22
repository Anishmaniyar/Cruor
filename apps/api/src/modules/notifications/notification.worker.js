import { Worker } from "bullmq";
import { isRedisEnabled, redisConnection } from "../../config/redis.js";
import * as NotificationService from "./notification.service.js";
import * as AppointmentService from "../appointments/appointment.service.js";
import * as InventoryService from "../blood-units/inventory.service.js";
import * as EligibilityService from "../eligibility/eligibility.service.js";
import { NotificationType } from "./notification.constants.js";
import * as NotificationRepository from "./notification.repository.js";
import AppError from "../../utils/appError.js";
import { logger } from "../../utils/logger.js";

const sendEmail = async (recipient, title, message) => {
  logger.debug(
    { event: "notification.channel_attempt", channel: "email" },
    "NOTIFICATION CHANNEL ATTEMPT",
  );
  // TODO: Integrate with actual email provider (SendGrid, SES, etc.)
  // For now, just log and mark as sent
  await NotificationRepository.markNotificationSent(
    recipient.userId,
    notification.id,
  );
};

const sendPushNotification = async (recipient, title, message) => {
  logger.debug(
    { event: "notification.channel_attempt", channel: "push" },
    "NOTIFICATION CHANNEL ATTEMPT",
  );
  // TODO: Integrate with push notification service (FCM, etc.)
};

const sendSMS = async (recipient, message) => {
  logger.debug(
    { event: "notification.channel_attempt", channel: "sms" },
    "NOTIFICATION CHANNEL ATTEMPT",
  );
  // TODO: Integrate with SMS provider (Twilio, etc.)
};

const notificationWorker = isRedisEnabled
  ? new Worker(
  "notificationQueue",

  async (job) => {
    switch (job.name) {
      case "sendNotificationJob": {
        const { notification, recipient } = job.data;

        console.log(`📥 Processing Notification ${notification.id}`);

        const title = notification.title;
        const message = notification.message;

        // Send via all channels in parallel
        await Promise.all([
          sendEmail(recipient, title, message),
          sendPushNotification(recipient, title, message),
          sendSMS(recipient, message),
        ]);

        // Mark notification as sent in database
        await NotificationRepository.markNotificationSent(
          recipient.userId,
          notification.id,
        );

        break;
      }

      case "expiryBloodUnitJob": {
        console.log("🩸 Running Inventory Expiry Job...");
        await InventoryService.expireBloodUnitsService();
        console.log("✅ Inventory Expiry Completed");
        break;
      }

      case "appointmentReminderJob": {
        console.log(" Running Appointment Reminder Job... ");
        await AppointmentService.sendAppointmentReminderService();
        console.log("Appointment Reminder Sent");
        break;
      }

      case "eligibilityReminderJob": {
        console.log(" Running eligibility Reminder Job");

        await EligibilityService.sendEligibilityReminderService();

        console.log("Eligiblity Reminder Sent");
        break;
      }

      case "campaignReminderJob": {
        console.log(" Running Campaign Reminder Job...");
        // TODO: Implement campaign reminder logic
        break;
      }

      default:
        console.log(`Unknown Job: ${job.name}`);
    }
  },

  {
    connection: redisConnection,
    concurrency: 10,
  },
    )
  : null;

notificationWorker?.on("error", (error) => {
  logger.error(
    { event: "notification.worker_error", error: error.message },
    "NOTIFICATION WORKER ERROR",
  );
});

notificationWorker?.on("completed", (job) => {
  logger.debug({ event: "notification.job_completed", jobId: job.id }, "JOB COMPLETED");
});

notificationWorker?.on("failed", async (job, err) => {
  console.error(`❌ Job ${job?.id} failed`, err.message);

  // Track failed job in database
  if (job) {
    try {
      const { name, data } = job;
      const { notificationId } = data || {};

      // Store failure in notifications table for inspection
      const existingNotif = await NotificationRepository.getNotificationById(
        notificationId,
      );

      if (existingNotif) {
        await NotificationRepository.updateFailureStatus(
          existingNotif.id,
          err.message,
        );
      }
    } catch (trackErr) {
      logger.error(
        { event: "job_failure_tracking_error", error: trackErr.message },
        "JOB FAILURE TRACKING FAILED",
      );
    }
  }
});

if (notificationWorker) {
  logger.info({ event: "notification.worker_started" }, "NOTIFICATION WORKER STARTED");
}

export default notificationWorker;