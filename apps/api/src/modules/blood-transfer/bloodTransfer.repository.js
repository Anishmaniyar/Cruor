import prisma from "../../db.js";

export const createBloodTransferRepository = async (data) => {
  return await prisma.bloodTransfer.create({
    data,
  });
};

export const updateTransferStatusRepository = async (transferId, status) => {
  return await prisma.bloodTransfer.update({
    where: {
      id: transferId,
    },
    data: {
      status,
    },
  });
};

export const findBloodRequestByIdRepository = async (tx, requestId) => {
  return await tx.bloodRequest.findUnique({
    where: {
      id: requestId,
    },
    include: {
      requestingHospital: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });
};

export const findBloodUnitsByIdsRepository = async (tx, bloodUnitIds) => {
  return await tx.bloodUnit.findMany({
    where: {
      id: {
        in: bloodUnitIds,
      },
    },
  });
};

export const attachBloodUnitsRepository = async (
  tx,
  transferId,
  bloodUnitIds,
) => {
  return await tx.transferBloodUnit.createMany({
    data: bloodUnitIds.map((bloodUnitId) => ({
      transferId,
      bloodUnitId,
    })),
  });
};

export const reserveBloodUnitsRepository = async (tx, bloodUnitIds) => {
  return await tx.bloodUnit.updateMany({
    where: {
      id: {
        in: bloodUnitIds,
      },
    },
    data: {
      currentStatus: "RESERVED",
    },
  });
};

export const updateBloodRequestStatusRepository = async (
  tx,
  requestId,
  status,
) => {
  return await tx.bloodRequest.update({
    where: {
      id: requestId,
    },
    data: {
      status,
    },
  });
};

export const getSentTransfersRepository = async (
  hospitalId,
  skip = 0,
  take = 20,
) => {
  return await prisma.bloodTransfer.findMany({
    where: {
      sourceHospitalId: hospitalId,
    },
    skip,
    take,
    include: {
      destinationHospital: {
        select: {
          id: true,
          name: true,
          address: true,
        },
      },
      bloodRequest: {
        select: {
          id: true,
          bloodGroup: true,
          unitsRequired: true,
          priority: true,
        },
      },
      bloodUnits: {
        include: {
          bloodUnit: {
            select: {
              id: true,
              bloodGroup: true,
              componentType: true,
              currentStatus: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });
};

export const getReceivedTransfersRepository = async (
  hospitalId,
  skip = 0,
  take = 20,
) => {
  return await prisma.bloodTransfer.findMany({
    where: {
      destinationHospitalId: hospitalId,
    },
    skip,
    take,
    include: {
      sourceHospital: {
        select: {
          id: true,
          name: true,
          address: true,
          phoneNo: true,
        },
      },
      bloodRequest: {
        select: {
          id: true,
          bloodGroup: true,
          unitsRequired: true,
          priority: true,
        },
      },
      bloodUnits: {
        include: {
          bloodUnit: {
            select: {
              id: true,
              bloodGroup: true,
              componentType: true,
              volume: true,
              currentStatus: true,
              expirationDate: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });
};

export const countSentTransfersRepository = async (hospitalId) => {
  return await prisma.bloodTransfer.count({
    where: { sourceHospitalId: hospitalId },
  });
};

export const countReceivedTransfersRepository = async (hospitalId) => {
  return await prisma.bloodTransfer.count({
    where: { destinationHospitalId: hospitalId },
  });
};

export const findHospitalTransferRepository = async (
  hospitalId,
  transferId,
) => {
  return await prisma.bloodTransfer.findFirst({
    where: {
      id: transferId,
      OR: [
        {
          sourceHospitalId: hospitalId,
        },
        {
          destinationHospitalId: hospitalId,
        },
      ],
    },
    include: {
      bloodRequest: true,
      sourceHospital: {
        select: {
          name: true,
        },
      },
      destinationHospital: true,
      bloodUnits: {
        include: {
          bloodUnit: true,
        },
      },
    },
  });
};

export const updateTransferStatusTxRepository = async (
  tx,
  transferId,
  status,
) => {
  return await tx.bloodTransfer.update({
    where: {
      id: transferId,
    },
    data: {
      status,
    },
  });
};

/**
 * Move a transfer to a new status only if it still has the expected status.
 * Returns null when another request already changed the status.
 */
export const transitionTransferStatusTxRepository = async (
  tx,
  transferId,
  currentStatus,
  newStatus,
) => {
  const result = await tx.bloodTransfer.updateMany({
    where: { id: transferId, status: currentStatus },
    data: { status: newStatus },
  });

  if (result.count === 0) {
    return null;
  }

  return await tx.bloodTransfer.findUnique({ where: { id: transferId } });
};

/**
 * Cancel a transfer only if it is still PENDING.
 * Returns null when another request already changed the status.
 */
export const cancelPendingTransferTxRepository = async (tx, transferId) => {
  const result = await tx.bloodTransfer.updateMany({
    where: { id: transferId, status: "PENDING" },
    data: { status: "CANCELLED" },
  });

  if (result.count === 0) {
    return null;
  }

  return await tx.bloodTransfer.findUnique({ where: { id: transferId } });
};

export const updateDispatchTimeRepository = async (tx, transferId) => {
  return await tx.bloodTransfer.update({
    where: {
      id: transferId,
    },
    data: {
      dispatchedAt: new Date(),
    },
  });
};

export const updateReceivedTimeRepository = async (tx, transferId) => {
  return await tx.bloodTransfer.update({
    where: {
      id: transferId,
    },
    data: {
      receivedAt: new Date(),
    },
  });
};

export const completeTransferRepository = async (tx, transferId) => {
  return await tx.bloodTransfer.update({
    where: {
      id: transferId,
    },
    data: {
      completedAt: new Date(),
    },
  });
};

export const markBloodUnitsTransferredRepository = async (
  tx,
  transferId,
  destinationHospitalId,
) => {
  // Move the reserved units to the destination hospital's inventory.
  return await tx.bloodUnit.updateMany({
    where: {
      transfers: {
        some: {
          transferId,
        },
      },
      currentStatus: "RESERVED",
    },
    data: {
      currentStatus: "AVAILABLE",
      hospitalId: destinationHospitalId,
    },
  });
};

export const releaseTransferUnitsRepository = async (tx, transferId) => {
  return await tx.bloodUnit.updateMany({
    where: {
      transfers: {
        some: {
          transferId,
        },
      },
      currentStatus: "RESERVED",
    },
    data: {
      currentStatus: "AVAILABLE",
    },
  });
};

export const reopenRequestRepository = async (tx, requestId) => {
  return await tx.bloodRequest.updateMany({
    where: { id: requestId, status: "FULFILLED" },
    data: { status: "OPEN" },
  });
};

export const findAcceptedOfferRepository = async (tx, requestId) => {
  return await tx.bloodRequestResponse.findMany({
    where: { bloodRequestId: requestId, status: "ACCEPTED" },
    select: { id: true, respondingHospitalId: true },
  });
};
