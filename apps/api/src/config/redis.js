import dotenv from "dotenv";

dotenv.config();

// Redis and the BullMQ workers are off by default. Set REDIS_ENABLED=true when
// a Redis instance is available. Until then the queue and worker modules
// export inert stand-ins, so a missing Redis cannot crash the API.
export const isRedisEnabled = process.env.REDIS_ENABLED === "true";

export const redisConnection = {
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
};

// Exported as null so any leftover usage fails fast and obviously in
// development rather than silently re-opening a Redis connection.
const redisClient = null;

export default redisClient;
