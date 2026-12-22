import { Router } from "express";
import {
  registerUser,
  loginUser,
  logoutUser,
  refreshAccessToken,
  getCurrentUser,
  updateUser,
  getUserById,
  updateUserById,
  changePassword,
  // forgotPassword,
  // resetPassword,
  registerHospital,
  loginHospital,
  getCurrentHospital,
  changeHospitalPassword,
  logoutHospital,
} from "./auth.controller.js";
import {
  registerUserSchema,
  loginUserSchema,
  updateUserSchema,
  changePasswordSchema,
  registerHospitalSchema,
  loginHospitalSchema,
} from "./auth.validator.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyUser } from "./auth.middleware.js";
import { verifyHospital } from "../../middleware/authorize.js";
import { validateUuidParam } from "../../middleware/validateUuidParam.js";
import {
  authLimiter,
  registrationLimiter,
  sensitiveWriteLimiter,
} from "../../middleware/rateLimiter.js";

const router = Router();

// USER
router.post(
  "/register",
  registrationLimiter,
  validateRequest(registerUserSchema),
  registerUser,
);

router.post(
  "/login",
  authLimiter,
  validateRequest(loginUserSchema),
  loginUser,
);

router.post("/logout", logoutUser);

router.post("/refresh", refreshAccessToken);

router.get("/me", verifyUser, getCurrentUser);

router.patch(
  "/me",
  verifyUser,
  validateRequest(updateUserSchema),
  updateUser,
);

router.patch(
  "/profile",
  verifyUser,
  validateRequest(updateUserSchema),
  updateUser,
);

router.patch(
  "/update-profile",
  verifyUser,
  validateRequest(updateUserSchema),
  updateUser,
);

router.patch(
  "/change-password",
  sensitiveWriteLimiter,
  verifyUser,
  validateRequest(changePasswordSchema),
  changePassword,
);

// router.post(
//   "/forgot-password",
//   validateRequest(forgotPasswordSchema),
//   forgotPassword,
// );
// router.post("/reset-password", resetPassword);

// HOSPITAL
router.post(
  "/hospital-register",
  registrationLimiter,
  validateRequest(registerHospitalSchema),
  registerHospital,
);

router.post(
  "/hospital-login",
  authLimiter,
  validateRequest(loginHospitalSchema),
  loginHospital,
);

router.get("/hospital-me", verifyHospital, getCurrentHospital);

router.post("/hospital-logout", logoutHospital);

// router.post("/hospitals/forgot-password", forgotHospitalPassword);

router.post(
  "/hospital/change-password",
  sensitiveWriteLimiter,
  verifyHospital,
  validateRequest(changePasswordSchema),
  changeHospitalPassword,
);

// id-based donor profile routes (ownership enforced in controller)
// Defined last so they do not shadow named routes above.
router.get("/:id", verifyUser, validateUuidParam(), getUserById);

router.patch(
  "/:id",
  verifyUser,
  validateUuidParam(),
  validateRequest(updateUserSchema),
  updateUserById,
);

export default router;
