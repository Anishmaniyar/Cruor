import { Router } from "express";

import { verifyUser } from "../auth/auth.middleware.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { validateUuidParam } from "../../middleware/validateUuidParam.js";

import {
  updateUserSchema,
} from "../auth/auth.validator.js";

import {
  getCurrentUser,
  getUserById,
  updateUser,
  updateUserById,
} from "../auth/auth.controller.js";

const router = Router();

// Current donor profile
router.get("/me", verifyUser, getCurrentUser);
router.patch("/me", verifyUser, validateRequest(updateUserSchema), updateUser);
router.patch("/profile", verifyUser, validateRequest(updateUserSchema), updateUser);
router.patch("/update-profile", verifyUser, validateRequest(updateUserSchema), updateUser);

// id-based donor profile (ownership enforced in controller)
router.get("/:id", verifyUser, validateUuidParam(), getUserById);
router.patch(
  "/:id",
  verifyUser,
  validateUuidParam(),
  validateRequest(updateUserSchema),
  updateUserById,
);

export default router;
