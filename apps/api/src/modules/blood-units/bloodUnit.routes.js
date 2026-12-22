import { Router } from "express";
import { verifyHospital } from "../../middleware/authorize.js";
import {
  bloodUnitInventory,
  blooodUnitofHospital,
  updateBloodUnitPacketStatus,
  bloodUnitInventorybyId,
  expireBloodUnitPacketStatus,
} from "./bloodUnit.controller.js";
import { updateBloodUnitStatusSchema } from "./bloodUnit.validator.js";
import { listBloodUnitsSchema } from "./bloodUnit.validator.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { validateUuidParam } from "../../middleware/validateUuidParam.js";

const router = Router();

router.get("/hospital", verifyHospital, bloodUnitInventory);

router.get(
  "/inventory",
  verifyHospital,
  validateRequest(listBloodUnitsSchema),
  bloodUnitInventory,
);

router.get(
  "/inventory/:id",
  verifyHospital,
  validateUuidParam(),
  bloodUnitInventorybyId,
);

router.patch(
  "/:id/status",
  verifyHospital,
  validateRequest(updateBloodUnitStatusSchema),
  updateBloodUnitPacketStatus,
);

// later this will become a background job
router.patch(
  "/:id/expire",
  verifyHospital,
  validateUuidParam(),
  expireBloodUnitPacketStatus,
);

export default router;