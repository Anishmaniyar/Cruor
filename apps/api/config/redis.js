import "dotenv/config";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

export const redisClient = {
  host: redisUrl.replace("redis://", "").replace(":6379", ""),
  port: 6379,
};

export const redisConnection = {
  host: redisUrl.replace("redis://", "").replace(":6379", ""),
  port: 6379,
};