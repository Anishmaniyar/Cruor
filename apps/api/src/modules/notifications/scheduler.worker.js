import { Worker } from "bullmq";
import { isRedisEnabled, redisConnection } from "../../config/redis.js";
import * as InventoryService from "../blood-units/inventory.service.js";
import * as AppointmnetService from "../appointments/appointment.service.js";
import * as EligiblityService from "../eligibility/eligibility.service.js";
import * as CampaignService from "../campaign/campaign.service.js";
import { logger } from "../../utils/logger.js";

const schedulerWorker = isRedisEnabled
  ? new Worker(
  "schedulerQueue",

  async (job) => {
    switch (job.name) {
      case "inventoryExpiryJob": {
        logger.info({ event: "inventory.expiry_started" }, "RUNNING INVENTORY EXPIRY JOB");

        await InventoryService.expireBloodUnitsService();

        logger.info({ event: "inventory.expiry_completed" }, "INVENTORY EXPIRY COMPLETED");
        break;
      }

      case "appointmentReminderJob": {
        logger.info({ event: "appointment.reminder_started" }, "RUNNING APPOINTMENT REMINDER JOB");

        await AppointmnetService.sendAppointmentReminderService();

        logger.info({ event: "appointment.reminder_sent" }, "APPOINTMENT REMINDER SENT");
        break;
      }

      case "eligibilityReminderJob": {
        logger.info({ event: "eligibility.reminder_started" }, "RUNNING ELIGIBILITY REMINDER JOB");

        await EligiblityService.sendEligibilityReminderService();

        logger.info({ event: "eligibility.reminder_sent" }, "ELIGIBILITY REMINDER SENT");
        break;
      }

      case "campaignReminderJob": {
        logger.info({ event: "campaign.reminder_started" }, "RUNNING CAMPAIGN REMINDER JOB");

        await CampaignService.registerCampaignReminderJob();

        logger.info({ event: "campaign.reminder_sent" }, "CAMPAIGN REMINDER SENT");
        break;
      }

      case "lowInventoryJob": {
        logger.info({ event: "inventory.low_check_started" }, "RUNNING LOW INVENTORY JOB");

        // TODO: Implement low inventory alert
        break;
      }

      default:
        logger.warn({ event: "scheduler.unknown_job", jobName: job.name }, "UNKNOWN SCHEDULER JOB");
    }
  },

  {
    connection: redisConnection,
    concurrency: 2,
  },
    )
  : null;

schedulerWorker?.on("error", (error) => {
  logger.error(
    { event: "scheduler.worker_error", error: error.message },
    "SCHEDULER WORKER ERROR",
  );
});

schedulerWorker?.on("completed", (job) => {
  logger.debug({ event: "scheduler.job_completed", jobId: job.id }, "JOB COMPLETED");
});

schedulerWorker?.on("failed", (job, err) => {
  logger.error(
    { event: "scheduler.job_failed", jobId: job?.id, error: err.message },
    "SCHEDULER JOB FAILED",
  );
  logger.error(
    { event: "scheduler_job_failed", error: err.message, jobName: job?.name },
    "SCHEDULER JOB FAILED",
  );
});

if (schedulerWorker) {
  logger.info({ event: "scheduler.worker_started" }, "SCHEDULER WORKER STARTED");
}

export default schedulerWorker;