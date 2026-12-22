import { Router } from "express";
import { verifyHospital } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import {
  createBloodRequestSchema,
  requestIdParamSchema,
  selectOfferSchema,
  offerResponseSchema,
  updateBloodRequestSchema,
} from "./bloodRequest.validator.js";
import {
  createBloodRequestData,
  updateBloodRequestData,
  getMyRequests,
  getAvailableRequests,
  getBloodRequestById,
  getRequestResponses,
  getIncomingOffers,
  getOutgoingOffers,
  rejectIncomingOffer,
  getMyResponse,
  acceptBloodRequest,
  rejectBloodRequest,
  cancelBloodRequest,
  selectOffer,
} from "./bloodRequest.controller.js";

const router = Router();

// ── Blood Request CRUD ──────────────────────

router.post(
  "/",
  verifyHospital,
  validateRequest(createBloodRequestSchema),
  createBloodRequestData,
);

router.patch(
  "/:id",
  verifyHospital,
  validateRequest(updateBloodRequestSchema),
  updateBloodRequestData,
);

router.get("/my", verifyHospital, getMyRequests);

router.get("/available", verifyHospital, getAvailableRequests);

// ── Offers ──────────────────────────────────

router.get("/offers/incoming", verifyHospital, getIncomingOffers);

router.get("/offers/outgoing", verifyHospital, getOutgoingOffers);

router.get(
  "/:id",
  verifyHospital,
  validateRequest(requestIdParamSchema),
  getBloodRequestById,
);

// ── Responses ───────────────────────────────

router.get(
  "/:id/responses",
  verifyHospital,
  validateRequest(requestIdParamSchema),
  getRequestResponses,
);

router.get(
  "/:id/my-response",
  verifyHospital,
  validateRequest(requestIdParamSchema),
  getMyResponse,
);

// ── Actions ─────────────────────────────────

router.post(
  "/:id/accept",
  verifyHospital,
  validateRequest(requestIdParamSchema),
  acceptBloodRequest,
);

router.post(
  "/:id/reject",
  verifyHospital,
  validateRequest(requestIdParamSchema),
  rejectBloodRequest,
);

router.patch(
  "/:id/cancel",
  verifyHospital,
  validateRequest(requestIdParamSchema),
  cancelBloodRequest,
);

router.patch(
  "/:id/offers/:responseId/reject",
  verifyHospital,
  validateRequest(offerResponseSchema),
  rejectIncomingOffer,
);

router.post(
  "/:id/select-offer/:responseId",
  verifyHospital,
  validateRequest(selectOfferSchema),
  selectOffer,
);

export default router;
