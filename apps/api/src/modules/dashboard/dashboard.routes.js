import { Router } from "express";
import { verifyUser } from "../auth/auth.middleware.js";
import { verifyHospital } from "../../middleware/authorize.js";
import { getDashboard } from "./dashboard.controller.js";
import { getHospitalDashboard } from "./hospitalDashboard.controller.js";

const router = Router();

router.get("/", verifyUser, getDashboard);

router.get("/hospital", verifyHospital, getHospitalDashboard);

export default router;
