import { Worker } from "bullmq";
import { isRedisEnabled, redisConnection } from "../../config/redis.js";
import * as AppointmentService from "../appointments/appointment.service.js";
import * as InventoryService from "../blood-units/inventory.service.js";
import * as EligibilityService from "../eligibility/eligibility.service.js";
import * as NotificationRepository from "./notification.repository.js";
import { logger } from "../../utils/logger.js";

const sendEmail = async (recipient, notification) => {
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

const sendPushNotification = async (_recipient, _title, _message) => {
  logger.debug(
    { event: "notification.channel_attempt", channel: "push" },
    "NOTIFICATION CHANNEL ATTEMPT",
  );
  // TODO: Integrate with push notification service (FCM, etc.)
};

const sendSMS = async (_recipient, _message) => {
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

        logger.info(
          { event: "notification.processing", notificationId: notification.id },
          "PROCESSING NOTIFICATION",
        );

        const title = notification.title;
        const message = notification.message;

        // Send via all channels in parallel
        await Promise.all([
          sendEmail(recipient, notification),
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
        logger.info({ event: "inventory.expiry_started" }, "RUNNING INVENTORY EXPIRY JOB");
        await InventoryService.expireBloodUnitsService();
        logger.info({ event: "inventory.expiry_completed" }, "INVENTORY EXPIRY COMPLETED");
        break;
      }

      case "appointmentReminderJob": {
        logger.info({ event: "appointment.reminder_started" }, "RUNNING APPOINTMENT REMINDER JOB");
        await AppointmentService.sendAppointmentReminderService();
        logger.info({ event: "appointment.reminder_sent" }, "APPOINTMENT REMINDER SENT");
        break;
      }

      case "eligibilityReminderJob": {
        logger.info({ event: "eligibility.reminder_started" }, "RUNNING ELIGIBILITY REMINDER JOB");

        await EligibilityService.sendEligibilityReminderService();

        logger.info({ event: "eligibility.reminder_sent" }, "ELIGIBILITY REMINDER SENT");
        break;
      }

      case "campaignReminderJob": {
        logger.info({ event: "campaign.reminder_started" }, "RUNNING CAMPAIGN REMINDER JOB");
        // TODO: Implement campaign reminder logic
        break;
      }

      default:
        logger.warn({ event: "notification.unknown_job", jobName: job.name }, "UNKNOWN NOTIFICATION JOB");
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
  logger.error(
    { event: "notification.job_failed", jobId: job?.id, error: err.message },
    "NOTIFICATION JOB FAILED",
  );

  // Track failed job in database
  if (job) {
    try {
      const { data } = job;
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