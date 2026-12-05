import * as BloodRequestRepository from "./bloodTransfer.repository.js";
import * as InventoryRepository from "../blood-units/inventory.repository.js";
import { prisma } from "../../db.js";
import allowedTransitions from "./bloodTransfer.transitions.js";
import * as NotificationService from "../notifications/notification.service.js";
import { NotificationType } from "../notifications/notification.constants.js";

import AppError from "../../utils/appError.js";

export const createBloodTransferService = async (
  senderHospitalId,
  requestId,
  idempotencyKey,
) => {
  // 1. Check idempotency key first
  if (idempotencyKey) {
    const existingKey = await BloodRequestRepository.findIdempotencyKeyRepo(
      idempotencyKey,
    );

    if (existingKey && existingKey.status !== "PENDING") {
      // Return cached result for this idempotency key
      return {
        status: "success",
        data: {
          transfer: existingKey.result,
          cached: true,
        },
      };
    }
  }

  const bloodRequest =
    await BloodRequestRepository.findBloodRequestByIdRepository(requestId);

  if (!bloodRequest) {
    throw new AppError("Blood request not found", 404);
  }

  if (bloodRequest.status !== "APPROVED") {
    throw new AppError(
      "Only approved blood requests can start a transfer",
      400,
    );
  }

  if (bloodRequest.approvedByHospitalId !== senderHospitalId) {
    throw new AppError(
      "Hospital is not authorized to start this transfer",
      403,
    );
  }

  return await prisma.$transaction(async (tx) => {
    // 2. Create or update idempotency key status to IN_PROGRESS
    if (idempotencyKey) {
      await BloodRequestRepository.createIdempotencyKeyRepo(tx, idempotencyKey, "IN_PROGRESS");
    }

    // 1. Lock the blood request row for update
    const lockedRequest = await tx.bloodRequest.findUnique({
      where: { id: requestId },
      lock: { mode: "update" },
    });

    if (!lockedRequest) {
      throw new AppError("Blood request not found", 404);
    }

    if (lockedRequest.status !== "APPROVED") {
      throw new AppError(
        "Only approved blood requests can start a transfer",
        400,
      );
    }

    if (lockedRequest.approvedByHospitalId !== senderHospitalId) {
      throw new AppError(
        "Hospital is not authorized to start this transfer",
        403,
      );
    }

    // 2. Lock and find available units from sender hospital with SELECT FOR UPDATE
    const availableUnits = await tx.bloodUnit.findMany({
      where: {
        hospitalId: senderHospitalId,
        bloodGroup: lockedRequest.bloodGroup,
        currentStatus: "AVAILABLE",
      },
      take: bloodRequest.unitsRequested,
      lock: {
        mode: "update",
      },
    });

    if (availableUnits.length < bloodRequest.unitsRequested) {
      throw new AppError("Insufficient blood units available", 400);
    }

    // 3. Reserve the units atomically
    await tx.bloodUnit.updateMany({
      where: {
        id: { in: availableUnits.map((u) => u.id) },
      },
      data: { currentStatus: "RESERVED" },
    });

    // 4. Create blood transfer
    const transfer = await BloodTransferRepository.createBloodTransferRepository({
      senderHospitalId,
      receiverHospitalId: bloodRequest.hospitalId,
      bloodRequestId: bloodRequest.id,
      status: "PENDING",
    });

    // 5. Link reserved units to transfer
    await BloodRequestRepository.linkUnitsToTransferTxRepo(
      tx,
      transfer.id,
      availableUnits.map((u) => u.id),
    );

    // 6. Update request status
    await BloodRequestRepository.updateRequestStatusTxRepo(
      tx,
      requestId,
      "TRANSFER_CREATED",
    );

    // 7. Notify
    await NotificationService.send({
      type: NotificationType.BLOOD_TRANSFER_CREATED,

      recipient: {
        hospitalId: bloodRequest.requestingHospitalId,
      },

      payload: {
        sourceHospitalName: bloodRequest.sourceHospital.name,
        bloodGroup: bloodRequest.bloodGroup,
        unitsTransferred: bloodRequest.unitsRequested,
      },
    });

    // 8. Update idempotency key with result on successful completion
    if (idempotencyKey) {
      await BloodRequestRepository.updateIdempotencyKeyRepo(
        tx,
        idempotencyKey,
        { status: "COMPLETED", result: { id: transfer.id, senderHospitalId, receiverHospitalId: bloodRequest.hospitalId } },
      );
    }

    return transfer;
  });
};

export const getSentTransfersService = async (hospitalId) => {
  return await BloodTransferRepository.getSentTransfersRepository(hospitalId);
};

export const getReceivedTransfersService = async (hospitalId) => {
  return await BloodTransferRepository.getReceivedTransfersRepository(
    hospitalId,
  );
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

  await NotificationService.send({
    type: NotificationType.BLOOD_TRANSFER_CANCELLED,

    recipient: {
      hospitalId: hospitalId,
    },

    payload: {
      sourceHospitalName: transfer.sourceHospital.name,
      bloodGroup: transfer.bloodGroup,
      unitsTransferred: transfer.bloodUnits,
    },
  });

  return await BloodTransferRepository.updateTransferStatusRepository(
    transferId,
    "CANCELLED",
  );
};

export const createBloodTransferService = async (
  sourceHospitalId,
  transferData,
  idempotencyKey,
) => {
  const { requestId, bloodUnitIds, notes } = transferData;

  // 1. Check idempotency key first
  if (idempotencyKey) {
    const existingKey = await BloodRequestRepository.findIdempotencyKeyRepo(
      idempotencyKey,
    );

    if (existingKey && existingKey.status !== "PENDING") {
      // Return cached result for this idempotency key
      return {
        status: "success",
        data: {
          transfer: existingKey.result,
          cached: true,
        },
      };
    }
  }

  return await prisma.$transaction(async (tx) => {
    // 2. Create or update idempotency key status to IN_PROGRESS
    if (idempotencyKey) {
      await BloodRequestRepository.createIdempotencyKeyRepo(tx, idempotencyKey, "IN_PROGRESS");
    }

    const bloodRequest = await BloodRequestRepository.findBloodRequestById(
      tx,
      requestId,
    );

    const bloodUnits = await BloodRequestRepository.findBloodUnitsByIds(
      tx,
      bloodUnitIds,
    );

    // validations

    const transfer = await BloodRequestRepository.createBloodTransfer(tx, {
      requestId,
      sourceHospitalId,
      destinationHospitalId: bloodRequest.requestingHospitalId,
      unitsTransferred: bloodUnitIds.length,
      notes,
    });

    await BloodRequestRepository.attachBloodUnits(
      tx,
      transfer.id,
      bloodUnitIds,
    );

    await BloodRequestRepository.reserveBloodUnits(tx, bloodUnitIds);

    await BloodRequestRepository.updateBloodRequestStatus(
      tx,
      requestId,
      "TRANSFER_CREATED",
    );

    // 3. Update idempotency key with result on successful completion
    if (idempotencyKey) {
      await BloodRequestRepository.updateIdempotencyKeyRepo(
        tx,
        idempotencyKey,
        { status: "COMPLETED", result: { id: transfer.id, sourceHospitalId, unitsTransferred: bloodUnitIds.length } },
      );
    }

    return transfer;
  });
};

export const getSentTransfersService = async (hospitalId) => {
  return await BloodTransferRepository.getSentTransfersRepository(hospitalId);
};

export const getReceivedTransfersService = async (hospitalId) => {
  return await BloodTransferRepository.getReceivedTransfersRepository(
    hospitalId,
  );
};

export const getTransferByIdService = async (hospitalId, transferId) => {
  const transfer = await BloodTransferRepository.findHospitalTransferRepository(
    hospitalId,
    transferId,
  );

  if (!transfer) {
    throw new AppError(
      "Transfer not found or you are not authorized to access it",
      404,
    );
  }

  return transfer;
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

  const updatedTransfer = await prisma.$transaction(async (tx) => {
    const updated =
      await BloodTransferRepository.updateTransferStatusRepository(
        tx,
        transferId,
        newStatus,
      );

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
      );
    }

    return updated;
  });

  if (newStatus === "DISPATCHED") {
    await NotificationService.send({
      type: NotificationType.TRANSFER_DISPATCHED,
      recipient: {
        hospitalId: transfer.destinationHospitalId,
      },
      payload: {
        sourceHospitalName: transfer.sourceHospital.name,
        bloodGroup: transfer.bloodRequest.bloodGroup,
        unitsTransferred: transfer.unitsTransferred,
      },
    });
  }

  if (newStatus === "RECEIVED") {
    await NotificationService.send({
      type: NotificationType.TRANSFER_RECEIVED,
      recipient: {
        hospitalId: transfer.sourceHospitalId,
      },
      payload: {
        destinationHospitalName: transfer.destinationHospital.name,
        bloodGroup: transfer.bloodRequest.bloodGroup,
        unitsTransferred: transfer.unitsTransferred,
      },
    });
  }

  if (newStatus === "COMPLETED") {
    await NotificationService.send({
      type: NotificationType.TRANSFER_COMPLETED,
      recipient: {
        hospitalId: transfer.sourceHospitalId,
      },
      payload: {
        destinationHospitalName: transfer.destinationHospital.name,
        bloodGroup: transfer.bloodRequest.bloodGroup,
        unitsTransferred: transfer.unitsTransferred,
      },
    });

    await NotificationService.send({
      type: NotificationType.TRANSFER_COMPLETED,
      recipient: {
        hospitalId: transfer.destinationHospitalId,
      },
      payload: {
        sourceHospitalName: transfer.sourceHospital.name,
        bloodGroup: transfer.bloodRequest.bloodGroup,
        unitsTransferred: transfer.unitsTransferred,
      },
    });
  }

  return updatedTransfer;
};
