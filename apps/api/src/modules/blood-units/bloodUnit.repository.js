import prisma from "../../db.js";

// Start of today (local time). Units that expire before this date cannot be used.
const startOfToday = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
};

export const findBloodUnitsofHospital = async (hospitalId) => {
  return await prisma.bloodUnit.findMany({
    where: {
      hospitalId: hospitalId,
    },
    select: {
      id: true,
      hospitalId: true,
      bloodGroup: true,
      componentType: true,
      collectionDate: true,
      expirationDate: true,
      volume: true,
      storageLocation: true,
      currentStatus: true,
      donor: {
        select: {
          name: true, // Correctly nested select for relation
        },
      },
    },
  });
};

export const findHospitalInventoryPaginated = async (hospitalId, page, limit, bloodGroup, status) => {
  const where = { hospitalId };
  if (bloodGroup) {
    where.bloodGroup = bloodGroup;
  }
  if (status) {
    where.currentStatus = status;
  }

  const skip = (page - 1) * limit;

  const [inventoryData, total] = await prisma.$transaction([
    prisma.bloodUnit.findMany({
      where,
      skip,
      take: limit,
      orderBy: { collectionDate: "desc" },
    }),
    prisma.bloodUnit.count({ where }),
  ]);

  return { inventoryData, total };
};

export const findBloodById = async (bloodUnitId) => {
  return await prisma.bloodUnit.findFirst({
    where: {
      id: bloodUnitId,
    },
  });
};

export const hospitalOwnedBloodUnitRepo = async (hospitalId, bloodUnitId) => {
  return await prisma.bloodUnit.findFirst({
    where: {
      id: bloodUnitId,
      hospitalId: hospitalId,
    },
    select: {
      id: true,
      hospitalId: true,
      bloodGroup: true,
      componentType: true,
      collectionDate: true,
      expirationDate: true,
      volume: true,
      storageLocation: true,
      currentStatus: true,
      donor: {
        select: {
          name: true,
        },
      },
    },
  });
};

export const updateBloodUnitStatusRepo = async (bloodUnitId, newStatus) => {
  return await prisma.bloodUnit.update({
    where: {
      id: bloodUnitId,
    },
    data: {
      currentStatus: newStatus,
    },
  });
};

export const findBloodUnitByIdRepo = async (bloodUnitId, hospitalId) => {
  return await prisma.bloodUnit.findFirst({
    where: {
      id: bloodUnitId,
      hospitalId: hospitalId,
    },
  });
};

export const createBloodUnitRepo = async (tx, bloodUnitData) => {
  return await tx.bloodUnit.create({
    data: bloodUnitData,
  });
};

export const findBloodUnitByDonationRepo = async (tx, donationId) => {
  return await tx.bloodUnit.findFirst({
    where: {
      donationId: donationId,
    },
  });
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

export const findAndReserveUnitsWithLockTxRepo = async (
  tx,
  hospitalId,
  bloodGroup,
  count,
) => {
  const units = await tx.bloodUnit.findMany({
    where: {
      hospitalId,
      bloodGroup,
      currentStatus: "AVAILABLE",
      expirationDate: { gte: startOfToday() },
    },
    take: count,
    orderBy: { collectionDate: "asc" },
  });

  if (units.length < count) {
    return null;
  }

  const unitIds = units.map((u) => u.id);

  const reserved = await tx.bloodUnit.updateMany({
    where: {
      id: { in: unitIds },
      currentStatus: "AVAILABLE",
    },
    data: { currentStatus: "RESERVED" },
  });

  if (reserved.count < count) {
    return null;
  }

  return await tx.bloodUnit.findMany({ where: { id: { in: unitIds } } });
};
