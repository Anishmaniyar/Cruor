import { Queue } from "bullmq";
import {
  isRedisEnabled,
  redisConnection,
} from "../../config/redis.js";
import { logger } from "../../utils/logger.js";

function createQueue() {
  const queue = new Queue("notificationQueue", {
    connection: redisConnection,
  });

  // Without this listener a Redis outage turns into an unhandled "error"
  // event, which stops the process.
  queue.on("error", (error) => {
    logger.error(
      { event: "notification.queue_error", error: error.message },
      "NOTIFICATION QUEUE ERROR",
    );
  });

  return queue;
}

// Inert queue used when Redis is disabled or missing. It keeps the same `add`
// and `close` methods so callers do not need to check the mode.
const disabledQueue = {
  add: async () => null,
  close: async () => {},
};

export const notificationQueue = isRedisEnabled
  ? createQueue()
  : disabledQueue;
