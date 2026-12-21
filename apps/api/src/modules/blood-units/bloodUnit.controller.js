import asyncHandler from "../../utils/asyncHandler.js";
import { logger } from "../../utils/logger.js";
import * as bloodUnitService from "./bloodUnit.service.js";
import * as inventoryService from "./inventory.service.js";

export const blooodUnitofHospital = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;

  const bloodUnit =
    await bloodUnitService.getbloodUnitofHospitalService(hospitalId);

  return res.status(200).json({
    status: "success",
    totalBloodUnits: bloodUnit.length, // Fixed with ':'
    data: {
      bloodUnit,
    },
  });
});

export const bloodUnitInventory = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const { page, limit, bloodGroup, status } = req.query;

  const inventoryData =
    await inventoryService.getHospitalInventoryService(
      hospitalId,
      parseInt(page) || 1,
      parseInt(limit) || 10,
      bloodGroup,
      status,
    );

  // getHospitalInventoryService returns a grouped array
  // [{ bloodGroup, _count: { id } }, ...].
  const grouped = Array.isArray(inventoryData) ? inventoryData : [];

  return res.status(200).json({
    status: "success",
    data: {
      total: grouped.length,
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 10,
      inventoryData: grouped,
    },
    message: "Blood units data fetched successfully",
  });
});

export const bloodUnitInventorybyId = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;

  const bloodUnitId = req.params.id;

  const bloodUnitData = await bloodUnitService.getbloodUnitByIdService(
    bloodUnitId,
    hospitalId,
  );

  return res.status(200).json({
    status: "success",
    data: {
      bloodUnitData,
    },
    message: "Blood units data fetched successfully",
  });
});

export const updateBloodUnitPacketStatus = asyncHandler(
  async (req, res, next) => {
    const hospitalId = req.hospital.id;

    const bloodUnitId = req.params.id;

    const { newStatus } = req.body;

    const updateStatus = await bloodUnitService.updateBloodUnitService(
      hospitalId,
      bloodUnitId,
      newStatus,
    );

    logger.info(
      {
        event: "blood_unit.status_updated",
        requestId: res.locals.requestId,
        bloodUnitId,
        hospitalId,
        newStatus,
      },
      "BLOOD UNIT STATUS UPDATED",
    );

    return res.status(200).json({
      status: "success",
      message: "Status updated successfully",
      data: updateStatus,
    });
  },
);

export const expireBloodUnitPacketStatus = asyncHandler(
  async (req, res, next) => {
    const hospitalId = req.hospital.id;

    const bloodUnitId = req.params.id;

    const expireBloodUnit = await bloodUnitService.expireBloodUnitService(
      hospitalId,
      bloodUnitId,
    );

    logger.info(
      {
        event: "blood_unit.expired",
        requestId: res.locals.requestId,
        bloodUnitId,
        hospitalId,
      },
      "BLOOD UNIT EXPIRED",
    );

    return res.status(200).json({
      status: "success",
      message: "Blood unit expired successfully",
      data: expireBloodUnit,
    });
  },
);
