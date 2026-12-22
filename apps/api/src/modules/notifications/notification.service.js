import asyncHandler from "../../utils/asyncHandler.js";
import { NotificationRegistry } from "./notification.registry.js";
import * as NotificationRepository from "./notification.repository.js";
import { notificationQueue } from "./notification.queue.js";
import AppError from "../../utils/appError.js";
import { logger } from "../../utils/logger.js";

export const send = async (data) => {
  const { type, recipient, payload } = data;

  const config = NotificationRegistry[type];

  if (!config) {
    throw new AppError(`Notification type '${type}' is invalid.`, 400);
  }

  const notification = config.template(payload);

  const createNotification = await NotificationRepository.createNotification({
    userId: recipient.userId,
    hospitalId: recipient.hospitalId,

    title: notification.title,

    message: notification.message,

    priority: config.priority,

    type,
  });

  // REDIS DISABLED - re-enable when Redis is configured
  // The notification row above is still written to Postgres; only the queue
  // dispatch is skipped. notification.queue.js exports a no-op stand-in, so
  // this resolves without Redis and without breaking the caller.
  try {
    await notificationQueue.add("sendNotificationJob", {
      notification: createNotification,
      recipient,
    });
  } catch (error) {
    logger.error(
      {
        event: "notification.queue_failed",
        notificationId: createNotification.id,
        type,
      },
      "NOTIFICATION QUEUE FAILED",
    );
    // The notification row is already saved. A queue outage must not fail the
    // appointment, donation, or campaign request that triggered it.
    return createNotification;
  }

  logger.info(
    {
      event: "notification.queued",
      notificationId: createNotification.id,
      type,
    },
    "NOTIFICATION QUEUED",
  );

  return createNotification;
};

export const sendBulk = async (type, recipients, payload) => {
  const config = NotificationRegistry[type];
  if (!config)
    throw new AppError(`Notification type '${type}' is invalid.`, 400);

  const notificationTemplate = config.template(payload);

  const originalPromises = recipients.map(async (recipient) => {
    const createdNotification = await NotificationRepository.createNotification(
      {
        userId: recipient.userId,
        title: notificationTemplate.title,
        message: notificationTemplate.message,
        priority: config.priority,
        type,
      },
    );

    // Same as `send` above: the notification is persisted first. If the queue
    // is unavailable the batch continues and the row stays for later retry.
    try {
      await notificationQueue.add(
        "sendNotificationJob",
        {
          notification: createdNotification,
          recipient,
        },
        {
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 5000,
          },

          removeOnComplete: 100,

          removeOnFail: 50,
        },
      );
    } catch (error) {
      logger.error(
        {
          event: "notification.bulk_queue_failed",
          notificationId: createdNotification.id,
          type,
        },
        "NOTIFICATION BULK QUEUE FAILED",
      );
    }

    return createdNotification;
  });

  const notifications = await Promise.all(originalPromises);

  // One line per batch, not per recipient — otherwise a bulk send spams 1000s
  // lines/min. Per-recipient failures already surface via notification.send
  // path / central error handler with requestId correlation.
  logger.info(
    { event: "notification.batch_queued", type, count: notifications.length },
    "NOTIFICATION BATCH QUEUED",
  );

  return notifications;
};

export const getAllNotificationService = async (userId) => {
  const response = await NotificationRepository.getNotification(userId);

  return response;
};

export const notificationIsReadService = async (userId, notifcationId) => {
  const userOwnsNotification = await NotificationRepository.getNotificationById(
    userId,
    notifcationId,
  );

  if (!userOwnsNotification) {
    throw new AppError("Notification is not owned by user", 403);
  }

  const updateNotification =
    await NotificationRepository.markAsRead(notifcationId);

  return updateNotification;
};

export const notificationIsAllReadService = async (userId) => {
  const updateAllNotification =
    await NotificationRepository.markAllRead(userId);

  return updateAllNotification;
};

export const deleteNotificationService = async (userId, notifcationId) => {
  const userOwnsNotification = await NotificationRepository.getNotificationById(
    userId,
    notifcationId,
  );

  if (!userOwnsNotification) {
    throw new AppError("Notification is not owned by user", 403);
  }

  const deleteNotification =
    await NotificationRepository.deleteNotification(notifcationId);

  return deleteNotification;
};
