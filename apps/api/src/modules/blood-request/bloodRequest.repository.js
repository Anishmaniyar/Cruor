import prisma from "../../db.js";
import AppError from "../../utils/appError.js";

// Start of today (local time). Units that expire before this date cannot be used.
const startOfToday = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
};

export const createBloodRequestRepo = async (data) => {
  return await prisma.bloodRequest.create({ data });
};

export const findRequestByIdRepo = async (id) => {
  return await prisma.bloodRequest.findUnique({ where: { id } });
};

export const updateBloodRequestRepo = async (id, data) => {
  return await prisma.bloodRequest.update({
    where: { id, status: "OPEN" },
    data,
  });
};

export const findMyRequestsRepo = async (hospitalId) => {
  return await prisma.bloodRequest.findMany({
    where: { requestingHospitalId: hospitalId },
    include: {
      responses: {
        include: {
          respondingHospital: {
            select: { id: true, name: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
};

export const findAvailableRequestsRepo = async (hospitalId) => {
  return await prisma.bloodRequest.findMany({
    where: {
      requestingHospitalId: { not: hospitalId },
      status: "OPEN",
    },
    include: {
      requestingHospital: {
        select: { id: true, name: true, address: true },
      },
      responses: {
        where: { respondingHospitalId: hospitalId },
        select: { id: true, status: true },
      },
    },
    orderBy: [
      { priority: "desc" },
      { createdAt: "desc" },
    ],
  });
};

export const findOpenRequestForBloodGroupRepo = async (hospitalId, bloodGroup) => {
  return await prisma.bloodRequest.findFirst({
    where: {
      requestingHospitalId: hospitalId,
      bloodGroup,
      status: "OPEN",
    },
  });
};

export const updateRequestStatusRepo = async (id, status) => {
  return await prisma.bloodRequest.update({
    where: { id },
    data: { status },
  });
};

export const updateRequestStatusTxRepo = async (tx, id, status) => {
  return await tx.bloodRequest.update({
    where: { id, status: "OPEN" },
    data: { status },
  });
};

export const findRequestByIdWithResponsesRepo = async (id) => {
  return await prisma.bloodRequest.findUnique({
    where: { id },
    include: {
      requestingHospital: {
        select: { id: true, name: true },
      },
      responses: {
        include: {
          respondingHospital: {
            select: { id: true, name: true },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });
};

export const findRequestByIdTxRepo = async (tx, id) => {
  return await tx.bloodRequest.findUnique({ where: { id } });
};

export const failRequestTxRepo = async (tx, id) => {
  return await tx.bloodRequest.update({
    where: { id },
    data: { status: "FAILED" },
  });
};

export const countAvailableUnitsTxRepo = async (tx, hospitalId, bloodGroup) => {
  return await tx.bloodUnit.count({
    where: {
      hospitalId,
      bloodGroup,
      currentStatus: "AVAILABLE",
      expirationDate: { gte: startOfToday() },
    },
  });
};

export const findAndReserveUnitsTxRepo = async (tx, hospitalId, bloodGroup, count) => {
  const units = await tx.bloodUnit.findMany({
    where: {
      hospitalId,
      bloodGroup,
      currentStatus: "AVAILABLE",
      expirationDate: { gte: startOfToday() },
    },
    take: count,
  });

  if (units.length < count) {
    return null;
  }

  await tx.bloodUnit.updateMany({
    where: {
      id: { in: units.map((u) => u.id) },
    },
    data: { currentStatus: "RESERVED" },
  });

  return units;
};

export const findIdempotencyKeyRepo = async (tx, key) => {
  return await tx.idempotencyKey.findFirst({
    where: { key },
  });
};

export const createIdempotencyKeyRepo = async (tx, key, status = "PENDING") => {
  return await tx.idempotencyKey.create({
    data: { key, status },
  });
};

export const updateIdempotencyKeyRepo = async (tx, key, updates) => {
  return await tx.idempotencyKey.update({
    where: { key },
    data: updates,
  });
};

export const createBloodTransferTxRepo = async (tx, data) => {
  return await tx.bloodTransfer.create({ data });
};

export const linkUnitsToTransferTxRepo = async (tx, transferId, bloodUnitIds) => {
  return await tx.transferBloodUnit.createMany({
    data: bloodUnitIds.map((bloodUnitId) => ({
      transferId,
      bloodUnitId,
    })),
  });
};

export const fulfillRequestTxRepo = async (tx, id) => {
  // Optimistic lock: only succeeds if status is still OPEN
  return await tx.bloodRequest.update({
    where: { id, status: "OPEN" },
    data: { status: "FULFILLED" },
  });
};

export const selectOfferAtomicTxRepo = async (
  tx,
  hospitalId,
  requestId,
  responseId,
) => {
  // Atomically select an offer: lock request, response, reserve units, decline others
  // 1. Lock the request row for update
  await tx.$queryRaw`SELECT id FROM blood_requests WHERE id = ${requestId} FOR UPDATE`;
  const bloodRequest = await tx.bloodRequest.findUnique({
    where: { id: requestId },
  });

  if (!bloodRequest) {
    throw new AppError("Blood request not found", 404);
  }

  if (bloodRequest.requestingHospitalId !== hospitalId) {
    throw new AppError(
      "You can only select offers for your own blood requests",
      403,
    );
  }

  if (bloodRequest.status !== "OPEN") {
    throw new AppError("Blood request is not open", 400);
  }

  // 2. Lock the response row for update
  await tx.$queryRaw`SELECT id FROM blood_request_responses WHERE id = ${responseId} FOR UPDATE`;
  const response = await tx.bloodRequestResponse.findUnique({
    where: { id: responseId },
  });

  if (
    !response ||
    response.bloodRequestId !== requestId ||
    response.status !== "ACCEPTED"
  ) {
    throw new AppError("Invalid response for this request", 400);
  }

  // 3. Reserve units from responding hospital with an atomic status guard
  const unitsToReserve = await tx.bloodUnit.findMany({
    where: {
      hospitalId: response.respondingHospitalId,
      bloodGroup: bloodRequest.bloodGroup,
      currentStatus: "AVAILABLE",
      expirationDate: { gte: startOfToday() },
    },
    take: bloodRequest.unitsRequired,
    orderBy: { collectionDate: "asc" },
  });

  if (unitsToReserve.length < bloodRequest.unitsRequired) {
    throw new AppError(
      "Could not reserve the required number of blood units",
      400,
    );
  }

  const reservedUnitIds = unitsToReserve.map((u) => u.id);

  // 4. Reserve the units (update status to RESERVED)
  const reserved = await tx.bloodUnit.updateMany({
    where: {
      id: { in: reservedUnitIds },
      currentStatus: "AVAILABLE",
    },
    data: { currentStatus: "RESERVED" },
  });

  if (reserved.count < bloodRequest.unitsRequired) {
    throw new AppError(
      "Could not reserve the required number of blood units",
      400,
    );
  }

  // 5. Create blood transfer
  const transfer = await tx.bloodTransfer.create({
    data: {
      requestId,
      sourceHospitalId: response.respondingHospitalId,
      destinationHospitalId: bloodRequest.requestingHospitalId,
      unitsTransferred: bloodRequest.unitsRequired,
      status: "PENDING",
    },
  });

  // 6. Link reserved units to transfer
  await tx.transferBloodUnit.createMany({
      data: reservedUnitIds.map((unitId) => ({
        transferId: transfer.id,
        bloodUnitId: unitId,
      })),
  });

  // 7. Decline all OTHER accepted responses for this request (excluding the selected one)
  await tx.bloodRequestResponse.updateMany({
    where: {
      bloodRequestId: requestId,
      status: "ACCEPTED",
      NOT: { id: responseId },
    },
    data: { status: "DECLINED" },
  });

  // 8. Mark request as FULFILLED (optimistic lock: only if still OPEN)
  await tx.bloodRequest.update({
    where: { id: requestId, status: "OPEN" },
    data: { status: "FULFILLED" },
  });

  return { response, transfer };
};
