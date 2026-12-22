import asyncHandler from "../../utils/asyncHandler.js";
import { logger } from "../../utils/logger.js";
import * as bloodRequestService from "./bloodRequest.service.js";

// ─────────────────────────────────────────────
//  Blood Request CRUD
// ─────────────────────────────────────────────

export const createBloodRequestData = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;

  const bloodRequestData = await bloodRequestService.createBloodRequestService(
    hospitalId,
    req.body,
  );

  logger.info(
    {
      event: "blood_request.created",
      requestId: res.locals.requestId,
      bloodRequestId: bloodRequestData.id,
      hospitalId,
    },
    "BLOOD REQUEST CREATED",
  );

  return res.status(201).json({
    status: "success",
    data: { bloodRequestData },
    message: "Blood request created successfully",
  });
});

export const updateBloodRequestData = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const requestId = req.params.id;

  const bloodRequestData = await bloodRequestService.updateBloodRequestService(
    hospitalId,
    requestId,
    req.body,
  );

  logger.info(
    {
      event: "blood_request.updated",
      requestId: res.locals.requestId,
      bloodRequestId: requestId,
      hospitalId,
    },
    "BLOOD REQUEST UPDATED",
  );

  return res.status(200).json({
    status: "success",
    data: { bloodRequestData },
    message: "Blood request updated successfully",
  });
});

export const getMyRequests = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;

  const bloodRequests = await bloodRequestService.getMyRequestsService(
    hospitalId,
  );

  return res.status(200).json({
    status: "success",
    results: bloodRequests.length,
    data: bloodRequests,
  });
});

export const getAvailableRequests = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;

  const bloodRequests =
    await bloodRequestService.getAvailableRequestsService(hospitalId);

  return res.status(200).json({
    status: "success",
    results: bloodRequests.length,
    data: bloodRequests,
  });
});

export const getBloodRequestById = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const requestId = req.params.id;

  const bloodRequest = await bloodRequestService.getRequestByIdService(
    hospitalId,
    requestId,
  );

  return res.status(200).json({
    status: "success",
    data: bloodRequest,
  });
});

export const getIncomingOffers = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);

  const { items, total } = await bloodRequestService.getIncomingOffersService(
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

export const getOutgoingOffers = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);

  const { items, total } = await bloodRequestService.getOutgoingOffersService(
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

export const rejectIncomingOffer = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const { id: requestId, responseId } = req.params;

  const offer = await bloodRequestService.rejectIncomingOfferService(
    hospitalId,
    requestId,
    responseId,
  );

  logger.info(
    {
      event: "blood_request.offer_rejected",
      requestId: res.locals.requestId,
      bloodRequestId: requestId,
      responseId,
      hospitalId,
    },
    "BLOOD REQUEST OFFER REJECTED",
  );

  return res.status(200).json({
    status: "success",
    data: offer,
    message: "Offer rejected successfully",
  });
});

export const getRequestResponses = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const requestId = req.params.id;

  const responses = await bloodRequestService.getRequestResponsesService(
    hospitalId,
    requestId,
  );

  return res.status(200).json({
    status: "success",
    results: responses.length,
    data: responses,
  });
});

export const getMyResponse = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const requestId = req.params.id;

  const response = await bloodRequestService.getMyResponseService(
    hospitalId,
    requestId,
  );

  return res.status(200).json({
    status: "success",
    data: response,
  });
});

// ─────────────────────────────────────────────
//  Actions (Accept, Reject, Cancel, Select Offer)
// ─────────────────────────────────────────────

export const acceptBloodRequest = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const requestId = req.params.id;

  const response = await bloodRequestService.acceptBloodRequestService(
    hospitalId,
    requestId,
  );

  logger.info(
    {
      event: "blood_request.response_accepted",
      requestId: res.locals.requestId,
      bloodRequestId: requestId,
      hospitalId,
    },
    "BLOOD REQUEST ACCEPTED",
  );

  return res.status(200).json({
    status: "success",
    data: response,
    message: "Blood request accepted successfully",
  });
});

export const rejectBloodRequest = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const requestId = req.params.id;

  const response = await bloodRequestService.rejectBloodRequestService(
    hospitalId,
    requestId,
  );

  logger.info(
    {
      event: "blood_request.response_rejected",
      requestId: res.locals.requestId,
      bloodRequestId: requestId,
      hospitalId,
    },
    "BLOOD REQUEST REJECTED",
  );

  return res.status(200).json({
    status: "success",
    data: response,
    message: "Blood request rejected",
  });
});

export const cancelBloodRequest = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const requestId = req.params.id;

  const bloodRequest = await bloodRequestService.cancelBloodRequestService(
    hospitalId,
    requestId,
  );

  logger.info(
    {
      event: "blood_request.cancelled",
      requestId: res.locals.requestId,
      bloodRequestId: requestId,
      hospitalId,
    },
    "BLOOD REQUEST CANCELLED",
  );

  return res.status(200).json({
    status: "success",
    data: bloodRequest,
    message: "Blood request cancelled successfully",
  });
});

export const selectOffer = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const { id: requestId, responseId } = req.params;

  const result = await bloodRequestService.selectOfferService(
    hospitalId,
    requestId,
    responseId,
  );

  logger.info(
    {
      event: "blood_request.offer_selected",
      requestId: res.locals.requestId,
      bloodRequestId: requestId,
      responseId,
      hospitalId,
    },
    "BLOOD REQUEST OFFER SELECTED",
  );

  return res.status(200).json({
    status: "success",
    data: result,
    message: "Offer selected successfully. Blood transfer initiated.",
  });
});
