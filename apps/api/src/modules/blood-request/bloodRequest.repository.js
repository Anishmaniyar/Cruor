import prisma from "../../db.js";

export const createBloodRequestRepo = async (data) => {
  return await prisma.bloodRequest.create({ data });
};

export const findRequestByIdRepo = async (id) => {
  return await prisma.bloodRequest.findUnique({ where: { id } });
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
    },
  });
};

export const findAndReserveUnitsTxRepo = async (tx, hospitalId, bloodGroup, count) => {
  const units = await tx.bloodUnit.findMany({
    where: {
      hospitalId,
      bloodGroup,
      currentStatus: "AVAILABLE",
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

export const selectOfferAtomicTxRepo = async (tx, requestId, responseId) => {
  // Atomically select an offer: lock request, response, reserve units, decline others
  // 1. Lock the request row for update
  const bloodRequest = await tx.bloodRequest.findUnique({
    where: { id: requestId },
    lock: { mode: "update" },
  });

  if (!bloodRequest) {
    throw new Error("Blood request not found");
  }

  // 2. Lock the response row for update
  const response = await tx.bloodRequestResponse.findUnique({
    where: { id: responseId },
    lock: { mode: "update" },
  });

  if (
    !response ||
    response.bloodRequestId !== requestId ||
    response.status !== "ACCEPTED"
  ) {
    throw new Error("Invalid response for this request");
  }

  // 3. Lock and reserve units from responding hospital using SELECT FOR UPDATE
  const unitsToReserve = await tx.bloodUnit.findMany({
    where: {
      hospitalId: response.respondingHospitalId,
      bloodGroup: bloodRequest.bloodGroup,
      currentStatus: "AVAILABLE",
    },
    take: bloodRequest.unitsRequired,
    lock: {
      mode: "update",
    },
  });

  if (unitsToReserve.length < bloodRequest.unitsRequired) {
    throw new Error(
      "Could not reserve the required number of blood units",
    );
  }

  // 4. Reserve the units (update status to RESERVED)
  await tx.bloodUnit.updateMany({
    where: {
      id: { in: unitsToReserve.map((u) => u.id) },
    },
    data: { currentStatus: "RESERVED" },
  });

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
    data: unitsToReserve.map((u) => ({
      transferId: transfer.id,
      bloodUnitId: u.id,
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
