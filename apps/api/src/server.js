import app from "./app.js";
import prisma from "./db.js";
import { config } from "./config/env.js";
import { logger } from "./utils/logger.js";
import "./config/redis.js";
import "./modules/notifications/notification.worker.js";
import "./modules/notifications/scheduler.worker.js";

const PORT = process.env.PORT ? Number(process.env.PORT) : config.server.port;

// Without these, a rejected promise or an uncaught throw kills the process and
// the deployment log shows nothing useful about why it died.
process.on("unhandledRejection", (reason) => {
  logger.error(
    { event: "server.unhandled_rejection", error: reason },
    "UNHANDLED REJECTION",
  );
});

process.on("uncaughtException", (error) => {
  // An uncaught exception leaves the process in an unknown state, so report it
  // and exit - the platform then restarts a healthy instance.
  logger.error(
    { event: "server.uncaught_exception", error },
    "UNCAUGHT EXCEPTION",
  );
  process.exit(1);
});

async function startServer() {
  try {
    logger.info(
      {
        event: "server.started",
        port: PORT,
        env: config.env,
        databaseUrlSet: Boolean(process.env.DATABASE_URL),
      },
      "SERVER STARTED",
    );
    logger.info(
      { event: "server.routes_mounted", basePath: "/api/v1" },
      "API MOUNTED",
    );

    await prisma.$connect();
    logger.info({ event: "db.connected" }, "DB CONNECTED");

    const server = app.listen(PORT, async () => {
      logger.info({ event: "server.listening", port: PORT }, "SERVER LISTENING");
    });

    const gracefulShutdown = async (signal) => {
      logger.info({ event: "server.stopping", signal }, "SERVER STOPPING");

      server.close(async () => {
        logger.info({ event: "server.http_closed", signal }, "HTTP SERVER CLOSED");

        await prisma.$disconnect();
        logger.info({ event: "server.stopped", signal }, "SERVER STOPPED");

        // Gracefully shut down BullMQ workers
        // Note: In a real deployment, you'd import worker instances and call .close()
        // For now, the process exit will stop the BullMQ worker polling
        process.exit(0);
      });
    };

    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  } catch (error) {
    logger.error({ event: "server.start_failed", error }, "SERVER START FAILED");
    await prisma.$disconnect();
    process.exit(1);
  }
}

startServer();