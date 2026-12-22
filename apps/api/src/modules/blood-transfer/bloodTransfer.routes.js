import { Router } from "express";
import { verifyHospital } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { validateUuidParam } from "../../middleware/validateUuidParam.js";
import {
  cancelTransferSchema,
  createBloodTransferSchema,
  updateTransferStatusSchema,
} from "./bloodTransfer.validator.js";
import {
  createBloodTransfer,
  getSentTransfers,
  getReceivedTransfers,
  getTransferById,
  cancelTransfer,
  updateTransferStatusController,
} from "./bloodTransfer.controller.js";

const router = Router();

// Start a transfer from an accepted offer for one of your open requests.
router.post(
  "/",
  verifyHospital,
  validateRequest(createBloodTransferSchema),
  createBloodTransfer,
);

router.get("/sent", verifyHospital, getSentTransfers);

router.get("/received", verifyHospital, getReceivedTransfers);

router.get("/:id", verifyHospital, validateUuidParam(), getTransferById);

router.patch(
  "/:id/status",
  verifyHospital,
  validateRequest(updateTransferStatusSchema),
  updateTransferStatusController,
);

router.patch(
  "/:id/cancel",
  verifyHospital,
  validateRequest(cancelTransferSchema),
  cancelTransfer,
);

export default router;
