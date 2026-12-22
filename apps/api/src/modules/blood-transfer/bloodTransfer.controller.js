import asyncHandler from "../../utils/asyncHandler.js";
import { logger } from "../../utils/logger.js";
import * as BloodTransferService from "./bloodTransfer.service.js";

export const createBloodTransfer = asyncHandler(async (req, res) => {
  const senderHospitalId = req.hospital.id;
  const requestId = req.body?.requestId ?? req.params.requestId;
  const idempotencyKey = req.headers["idempotency-key"];

  const transfer = await BloodTransferService.createBloodTransferService(
    senderHospitalId,
    requestId,
    idempotencyKey ? String(idempotencyKey) : undefined,
  );

  logger.info(
    {
      event: "blood_transfer.created",
      requestId: res.locals.requestId,
      transferId: transfer.id,
      senderHospitalId,
      idempotencyKey: idempotencyKey,
    },
    "BLOOD TRANSFER CREATED",
  );

  // If cached result from idempotency key, return original result
  if (transfer.data?.cached) {
    return res.status(200).json({
      status: "success",
      data: {
        transfer: transfer.data.transfer,
        cached: true,
      },
      message: "Blood transfer created successfully (request replayed)",
    });
  }

  return res.status(201).json({
    status: "success",
    data: transfer,
    message: "Blood transfer created successfully",
  });
});

export const getSentTransfers = asyncHandler(async (req, res) => {
  const hospitalId = req.hospital.id;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);

  const { items, total } = await BloodTransferService.getSentTransfersService(
    hospitalId,
    page,
    limit,
  );

  return res.status(200).json({
    status: "success",
    results: items.length,
    data: items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const getReceivedTransfers = asyncHandler(async (req, res) => {
  const hospitalId = req.hospital.id;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);

  const { items, total } =
    await BloodTransferService.getReceivedTransfersService(
      hospitalId,
      page,
      limit,
    );

  return res.status(200).json({
    status: "success",
    results: items.length,
    data: items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const getTransferById = asyncHandler(async (req, res) => {
  const hospitalId = req.hospital.id;
  const transferId = req.params.id;

  const transfer = await BloodTransferService.getTransferByIdService(
    hospitalId,
    transferId,
  );

  return res.status(200).json({
    status: "success",
    data: transfer,
  });
});

export const cancelTransfer = asyncHandler(async (req, res) => {
  const hospitalId = req.hospital.id;
  const transferId = req.params.id;

  const transfer = await BloodTransferService.cancelTransferService(
    hospitalId,
    transferId,
  );

  logger.info(
    {
      event: "blood_transfer.cancelled",
      requestId: res.locals.requestId,
      transferId: transfer.id,
      hospitalId,
    },
    "BLOOD TRANSFER CANCELLED",
  );

  return res.status(200).json({
    status: "success",
    data: transfer,
    message: "Transfer cancelled successfully",
  });
});

export const createBloodTransferController = asyncHandler(async (req, res) => {
  const sourceHospitalId = req.hospital.id;
  const transferData = req.validatedData;
  const idempotencyKey = req.headers["idempotency-key"];

  const transfer = await BloodTransferService.createBloodTransferService(
    sourceHospitalId,
    transferData,
    idempotencyKey ? String(idempotencyKey) : undefined,
  );

  logger.info(
    {
      event: "blood_transfer.created",
      requestId: res.locals.requestId,
      transferId: transfer.id,
      sourceHospitalId,
      idempotencyKey: idempotencyKey,
    },
    "BLOOD TRANSFER CREATED",
  );

  // If cached result from idempotency key, return original result
  if (transfer.data?.cached) {
    return res.status(200).json({
      status: "success",
      data: {
        transfer: transfer.data.transfer,
        cached: transfer.cached,
      },
      message: "Blood transfer created successfully (request replayed)",
    });
  }

  return res.status(201).json({
    status: "success",
    data: transfer,
    message: "Blood transfer created successfully",
  });
});

export const getSentTransfersController = asyncHandler(async (req, res) => {
  const hospitalId = req.hospital.id;

  const transfers =
    await BloodTransferService.getSentTransfersService(hospitalId);

  return res.status(200).json({
    status: "success",
    data: transfers,
    message: "Sent transfers fetched successfully",
  });
});

export const getReceivedTransfersController = asyncHandler(async (req, res) => {
  const hospitalId = req.hospital.id;

  const transfers =
    await BloodTransferService.getReceivedTransfersService(hospitalId);

  return res.status(200).json({
    status: "success",
    data: transfers,
    message: "Received transfers fetched successfully",
  });
});

export const getTransferByIdController = asyncHandler(async (req, res) => {
  const hospitalId = req.hospital.id;
  const { id: transferId } = req.params;

  const transfer = await BloodTransferService.getTransferByIdService(
    hospitalId,
    transferId,
  );

  return res.status(200).json({
    status: "success",
    data: transfer,
    message: "Transfer fetched successfully",
  });
});

export const updateTransferStatusController = asyncHandler(async (req, res) => {
  const hospitalId = req.hospital.id;
  const { id: transferId } = req.params;
  const { status } = req.validatedData;

  const transfer = await BloodTransferService.updateTransferStatusService(
    hospitalId,
    transferId,
    status,
  );

  logger.info(
    {
      event: "blood_transfer.status_updated",
      requestId: res.locals.requestId,
      transferId: transfer.id,
      hospitalId,
      status,
    },
    "BLOOD TRANSFER STATUS UPDATED",
  );

  return res.status(200).json({
    status: "success",
    data: transfer,
    message: "Transfer status updated successfully",
  });
});
