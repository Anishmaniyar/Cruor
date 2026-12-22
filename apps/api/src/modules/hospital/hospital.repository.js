import prisma from "../../db.js";

const safeSelect = {
  id: true,
  name: true,
  email: true,
  phoneNo: true,
  address: true,
  registrationId: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

export const findAllHospitals = async () => {
  return await prisma.hospital.findMany({ select: safeSelect });
};

export const findHospitalById = async (id) => {
  return await prisma.hospital.findUnique({
    where: { id },
    select: safeSelect,
  });
};

export const searchHospitals = async (query) => {
  const term =
    (typeof query === "string" ? query : query?.name || query?.city || "") || "";

  const where = term
    ? {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { address: { contains: term, mode: "insensitive" } },
        ],
      }
    : {};

  return await prisma.hospital.findMany({
    where,
    select: {
      id: true,
      name: true,
      email: true,
      phoneNo: true,
      address: true,
      registrationId: true,
    },
  });
};

export const updateHospital = async (id, data) => {
  return await prisma.hospital.update({
    where: { id },
    data,
    select: {
      id: true,
      name: true,
      email: true,
      phoneNo: true,
      address: true,
      registrationId: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  });
};
