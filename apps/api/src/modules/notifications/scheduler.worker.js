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
        console.log("🩸 Running Inventory Expiry Job...");

        await InventoryService.expireBloodUnitsService();

        console.log("✅ Inventory Expiry Completed");
        break;
      }

      case "appointmentReminderJob": {
        console.log(" Running Appointment Reminder Job... ");

        await AppointmnetService.sendAppointmentReminderService();

        console.log("Appointment Reminder Sent");
        break;
      }

      case "eligibilityReminderJob": {
        console.log(" Running eligibility Reminder Job");

        await EligiblityService.sendEligibilityReminderService();

        console.log("Eligiblity Reminder Sent");
        break;
      }

      case "campaignReminderJob": {
        console.log(" Running Campaign Reminder Job...");

        await CampaignService.registerCampaignReminderJob();

        console.log("Campaign Reminder Sent");
        break;
      }

      case "lowInventoryJob": {
        console.log(" Running Low Inventory Job...");

        // TODO: Implement low inventory alert
        break;
      }

      default:
        console.log(`Unknown Scheduler Job: ${job.name}`);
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
  console.error(`❌ Job ${job?.id} failed`, err.message);
  logger.error(
    { event: "scheduler_job_failed", error: err.message, jobName: job?.name },
    "SCHEDULER JOB FAILED",
  );
});

if (schedulerWorker) {
  logger.info({ event: "scheduler.worker_started" }, "SCHEDULER WORKER STARTED");
}

export default schedulerWorker;