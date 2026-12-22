import prisma from "../../db.js";

export const getHospitalInventoryRepository = async (hospitalId) => {
  return await prisma.bloodUnit.groupBy({
    by: ["bloodGroup"],
    where: {
      hospitalId,
      currentStatus: "AVAILABLE",
    },
    _count: {
      id: true,
    },
    orderBy: {
      bloodGroup: "asc",
    },
  });
};

export const getAvailableUnitsRepository = async (hospitalId, bloodGroup) => {
  return await prisma.bloodUnit.count({
    where: {
      hospitalId,
      bloodGroup,
      currentStatus: "AVAILABLE",
      expirationDate: { gte: startOfToday() },
    },
  });
};

/**
 * Mark available units whose expiration date has passed as EXPIRED.
 * Runs before inventory reads so counts and statuses stay correct.
 */
export const expireOverdueUnitsRepository = async (hospitalId) => {
  return await prisma.bloodUnit.updateMany({
    where: {
      hospitalId,
      currentStatus: "AVAILABLE",
      expirationDate: { lt: startOfToday() },
    },
    data: { currentStatus: "EXPIRED" },
  });
};

export const findInventoryUnitsRepository = async (
  hospitalId,
  { page, limit, bloodGroup, status },
) => {
  const where = { hospitalId };
  if (bloodGroup) where.bloodGroup = bloodGroup;
  if (status) where.currentStatus = status;

  const skip = (page - 1) * limit;

  const [units, total] = await prisma.$transaction([
    prisma.bloodUnit.findMany({
      where,
      skip,
      take: limit,
      orderBy: { collectionDate: "desc" },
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
        donor: { select: { name: true } },
      },
    }),
    prisma.bloodUnit.count({ where }),
  ]);

  return { units, total };
};

const startOfToday = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
};
