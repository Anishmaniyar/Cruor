import app from "./app.js";
import prisma from "./db.js";
import { config } from "./config/env.js";
import { logger } from "./utils/logger.js";
import "./config/redis.js";
import notificationWorker from "./modules/notifications/notification.worker.js";
import schedulerWorker from "./modules/notifications/scheduler.worker.js";
import { notificationQueue } from "./modules/notifications/notification.queue.js";

const PORT = process.env.PORT ? Number(process.env.PORT) : config.server.port;

// Without these, a rejected promise or an uncaught throw kills the process and
// the deployment log shows nothing useful about why it died.
process.on("unhandledRejection", (reason) => {
  logger.error(
    { event: "server.unhandled_rejection", errorMessage: reason?.message ?? String(reason) },
    "UNHANDLED REJECTION",
  );
});

process.on("uncaughtException", (error) => {
  // An uncaught exception leaves the process in an unknown state, so report it
  // and exit - the platform then restarts a healthy instance.
  logger.fatal(
    {
      event: "server.uncaught_exception",
      errorMessage: error.message,
      errorStack: error.stack,
    },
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

    // Fail fast: do not accept traffic if the database is unreachable.
    // $connect() is lazy with the driver adapter, so run a real query.
    await prisma.$queryRaw`SELECT 1`;
    logger.info({ event: "db.connected" }, "DB CONNECTED");

    const server = app.listen(PORT, () => {
      logger.info({ event: "server.listening", port: PORT }, "SERVER LISTENING");
    });

    // A slow client must not hold a socket or a request open forever.
    server.requestTimeout = 30_000;
    server.headersTimeout = 10_000;
    server.keepAliveTimeout = 5_000;

    let shuttingDown = false;

    const gracefulShutdown = async (signal) => {
      if (shuttingDown) return;
      shuttingDown = true;

      logger.info({ event: "server.stopping", signal }, "SERVER STOPPING");

      // If in-flight requests or a stuck dependency keep the server open,
      // stop waiting after 10 seconds so the platform can restart cleanly.
      const forceExit = setTimeout(() => {
        logger.error(
          { event: "server.shutdown_timeout", signal },
          "SERVER SHUTDOWN TIMED OUT",
        );
        server.closeAllConnections?.();
        process.exit(1);
      }, 10_000);
      forceExit.unref();

      server.close(async (closeError) => {
        try {
          await notificationWorker?.close();
          await schedulerWorker?.close();
          await notificationQueue.close();
          await prisma.$disconnect();
        } catch (error) {
          logger.error(
            {
              event: "server.shutdown_cleanup_failed",
              errorMessage: error.message,
            },
            "SERVER SHUTDOWN CLEANUP FAILED",
          );
        }

        clearTimeout(forceExit);

        if (closeError) {
          logger.error(
            { event: "server.close_failed", errorMessage: closeError.message },
            "HTTP SERVER CLOSE FAILED",
          );
          process.exit(1);
        }

        logger.info({ event: "server.stopped", signal }, "SERVER STOPPED");
        process.exit(0);
      });
    };

    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  } catch (error) {
    logger.fatal(
      {
        event: "server.start_failed",
        errorMessage: error.message,
        errorStack: error.stack,
      },
      "SERVER START FAILED",
    );
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  }
}

startServer();
