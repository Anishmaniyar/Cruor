import * as BloodRequestRepository from "./bloodTransfer.repository.js";
import * as RequestRepository from "../blood-request/bloodRequest.repository.js";
import * as BloodTransferRepository from "./bloodTransfer.repository.js";
import * as InventoryRepository from "../blood-units/inventory.repository.js";
import prisma from "../../db.js";
import allowedTransitions from "./bloodTransfer.transitions.js";
import * as NotificationService from "../notifications/notification.service.js";
import { NotificationType } from "../notifications/notification.constants.js";

import AppError from "../../utils/appError.js";

// Start of today (local time). Units that expire before this date cannot be used.
const startOfToday = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
};

export const createBloodTransferService = async (
  senderHospitalId,
  requestId,
  idempotencyKey,
) => {
  if (idempotencyKey) {
    idempotencyKey = `${senderHospitalId}:${idempotencyKey}`;
  }

  // 1. Replay an idempotent request.
  if (idempotencyKey) {
    const existingKey = await RequestRepository.findIdempotencyKeyRepo(
      prisma,
      idempotencyKey,
    );

    if (existingKey && existingKey.status !== "PENDING") {
      return {
        status: "success",
        data: {
          transfer: existingKey.result,
          cached: true,
        },
      };
    }
  }

  const bloodRequest = await BloodRequestRepository.findBloodRequestByIdRepository(
    prisma,
    requestId,
  );

  if (!bloodRequest) {
    throw new AppError("Blood request not found", 404);
  }

  // Only the requesting (destination) hospital can start a transfer.
  if (bloodRequest.requestingHospitalId !== senderHospitalId) {
    throw new AppError(
      "Hospital is not authorized to start this transfer",
      403,
    );
  }

  if (bloodRequest.status !== "OPEN") {
    throw new AppError("Only open blood requests can start a transfer", 400);
  }

  const acceptedOffers = await BloodTransferRepository.findAcceptedOfferRepository(
    prisma,
    requestId,
  );

  if (acceptedOffers.length === 0) {
    throw new AppError(
      "No accepted offer is available for this blood request",
      400,
    );
  }

  if (acceptedOffers.length > 1) {
    throw new AppError(
      "Multiple accepted offers exist. Select one offer to start the transfer",
      409,
    );
  }

  const offer = acceptedOffers[0];

  return await prisma.$transaction(async (tx) => {
    if (idempotencyKey) {
      await RequestRepository.createIdempotencyKeyRepo(
        tx,
        idempotencyKey,
        "IN_PROGRESS",
      );
    }

    // Select the accepted offer atomically. This validates the source and
    // destination hospitals, reserves the units, creates the transfer, and
    // marks the request as FULFILLED.
    const result = await RequestRepository.selectOfferAtomicTxRepo(
      tx,
      senderHospitalId,
      requestId,
      offer.id,
    );

    if (idempotencyKey) {
      await RequestRepository.updateIdempotencyKeyRepo(
        tx,
        idempotencyKey,
        {
          status: "COMPLETED",
          result: {
            id: result.transfer.id,
            senderHospitalId: offer.respondingHospitalId,
            receiverHospitalId: bloodRequest.requestingHospitalId,
          },
        },
      );
    }

    return result.transfer;
  });
};

export const getSentTransfersService = async (
  hospitalId,
  page = 1,
  limit = 20,
) => {
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    BloodTransferRepository.getSentTransfersRepository(hospitalId, skip, limit),
    BloodTransferRepository.countSentTransfersRepository(hospitalId),
  ]);

  return { items, total };
};

export const getReceivedTransfersService = async (
  hospitalId,
  page = 1,
  limit = 20,
) => {
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    BloodTransferRepository.getReceivedTransfersRepository(
      hospitalId,
      skip,
      limit,
    ),
    BloodTransferRepository.countReceivedTransfersRepository(hospitalId),
  ]);

  return { items, total };
};

export const getTransferByIdService = async (hospitalId, transferId) => {
  const transfer = await BloodTransferRepository.findHospitalTransferRepository(
    hospitalId,
    transferId,
  );

  if (!transfer) {
    throw new AppError("Transfer not found or access denied", 404);
  }

  return transfer;
};

const STATUS_ALLOWED_ACTOR = {
  DISPATCHED: "sourceHospitalId",
  RECEIVED: "destinationHospitalId",
  COMPLETED: "sourceHospitalId",
};

export const cancelTransferService = async (hospitalId, transferId) => {
  const transfer = await BloodTransferRepository.findHospitalTransferRepository(
    hospitalId,
    transferId,
  );

  if (!transfer) {
    throw new AppError("Transfer not found or access denied", 404);
  }

  if (transfer.status !== "PENDING") {
    throw new AppError("Only pending transfers can be cancelled", 400);
  }

  const counterpartyId =
    transfer.sourceHospitalId === hospitalId
      ? transfer.destinationHospitalId
      : transfer.sourceHospitalId;

  const cancelled = await prisma.$transaction(async (tx) => {
    // Guard the status so two concurrent requests cannot both cancel.
    const updated = await BloodTransferRepository.cancelPendingTransferTxRepository(
      tx,
      transferId,
    );

    if (!updated) {
      throw new AppError(
        "This transfer was already updated. Only pending transfers can be cancelled",
        409,
      );
    }

    // Release the reserved units back to the source inventory.
    await BloodTransferRepository.releaseTransferUnitsRepository(tx, transferId);

    // A cancelled transfer must not leave its request fulfilled.
    await BloodTransferRepository.reopenRequestRepository(tx, transfer.requestId);

    return updated;
  });

  await NotificationService.send({
    type: NotificationType.BLOOD_TRANSFER_CANCELLED,

    recipient: {
      hospitalId: counterpartyId,
    },

    payload: {
      sourceHospitalName: transfer.sourceHospital.name,
      bloodGroup: transfer.bloodRequest.bloodGroup,
      unitsTransferred: transfer.unitsTransferred,
    },
  });

  return cancelled;
};

export const updateTransferStatusService = async (
  hospitalId,
  transferId,
  newStatus,
) => {
  const transfer = await BloodTransferRepository.findHospitalTransferRepository(
    hospitalId,
    transferId,
  );

  if (!transfer) {
    throw new AppError("Transfer not found or not owned by hospital", 404);
  }

  const currentStatus = transfer.status;

  const allowed = allowedTransitions[currentStatus]?.includes(newStatus);

  if (!allowed) {
    throw new AppError(
      `Cannot change status from ${currentStatus} to ${newStatus}`,
      400,
    );
  }

  const requiredActor = STATUS_ALLOWED_ACTOR[newStatus];
  if (requiredActor && transfer[requiredActor] !== hospitalId) {
    const party = requiredActor === "sourceHospitalId" ? "source" : "destination";
    throw new AppError(
      `Only the ${party} hospital can mark a transfer as ${newStatus}`,
      403,
    );
  }

  const updatedTransfer = await prisma.$transaction(async (tx) => {
    // Guard the status so two concurrent requests cannot both advance it.
    const updated =
      await BloodTransferRepository.transitionTransferStatusTxRepository(
        tx,
        transferId,
        currentStatus,
        newStatus,
      );

    if (!updated) {
      throw new AppError(
        "This transfer was already updated by another request",
        409,
      );
    }

    if (newStatus === "DISPATCHED") {
      await BloodTransferRepository.updateDispatchTimeRepository(
        tx,
        transferId,
      );
    }

    if (newStatus === "RECEIVED") {
      await BloodTransferRepository.updateReceivedTimeRepository(
        tx,
        transferId,
      );
    }

    if (newStatus === "COMPLETED") {
      await BloodTransferRepository.completeTransferRepository(tx, transferId);

      await BloodTransferRepository.markBloodUnitsTransferredRepository(
        tx,
        transferId,
        transfer.destinationHospitalId,
      );
    }

    return updated;
  });

  if (newStatus === "DISPATCHED") {
    await NotificationService.send({
      type: NotificationType.BLOOD_TRANSFER_DISPATCHED,
      recipient: {
        hospitalId: transfer.destinationHospitalId,
      },
      payload: {
        sourceHospitalName: transfer.sourceHospital.name,
        destinationHospitalName: transfer.destinationHospital.name,
        bloodGroup: transfer.bloodRequest.bloodGroup,
        unitsTransferred: transfer.unitsTransferred,
      },
    });
  }

  if (newStatus === "RECEIVED") {
    await NotificationService.send({
      type: NotificationType.BLOOD_TRANSFER_RECEIVED,
      recipient: {
        hospitalId: transfer.sourceHospitalId,
      },
      payload: {
        sourceHospitalName: transfer.sourceHospital.name,
        destinationHospitalName: transfer.destinationHospital.name,
        bloodGroup: transfer.bloodRequest.bloodGroup,
        unitsTransferred: transfer.unitsTransferred,
      },
    });
  }

  if (newStatus === "COMPLETED") {
    await NotificationService.send({
      type: NotificationType.BLOOD_TRANSFER_COMPLETED,
      recipient: {
        hospitalId: transfer.sourceHospitalId,
      },
      payload: {
        sourceHospitalName: transfer.sourceHospital.name,
        destinationHospitalName: transfer.destinationHospital.name,
        bloodGroup: transfer.bloodRequest.bloodGroup,
        unitsTransferred: transfer.unitsTransferred,
      },
    });

    await NotificationService.send({
      type: NotificationType.BLOOD_TRANSFER_COMPLETED,
      recipient: {
        hospitalId: transfer.destinationHospitalId,
      },
      payload: {
        sourceHospitalName: transfer.sourceHospital.name,
        destinationHospitalName: transfer.destinationHospital.name,
        bloodGroup: transfer.bloodRequest.bloodGroup,
        unitsTransferred: transfer.unitsTransferred,
      },
    });
  }

  return updatedTransfer;
};
