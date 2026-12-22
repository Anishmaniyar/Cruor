import asyncHandler from "../../utils/asyncHandler.js";
import AppError from "../../utils/appError.js";
import { logger } from "../../utils/logger.js";
import * as hospitalService from "./hospital.service.js";

export const getHospitals = asyncHandler(async (req, res, next) => {
  const hospitals = await hospitalService.getAllHopitalService();

  return res.status(200).json({
    status: "success",
    results: hospitals.length,
    data: {
      hospitals,
    },
  });
});

export const getHospitalId = asyncHandler(async (req, res, next) => {
  const id = req.params.id;

  const hospital = await hospitalService.getHospitalByIdService(id);

  return res.status(200).json({
    status: "success",
    data: {
      hospital,
      message: "Hospital found successfully",
    },
  });
});

export const updateHospital = asyncHandler(async (req, res, next) => {
  const { email, name, phoneNo, address } = req.body;
  const id = req.params.id;

  // Ownership guard: a hospital may only update its own profile.
  if (req.hospital.id !== id) {
    return next(
      new AppError("You can only update your own hospital profile", 403),
    );
  }

  const hospital = await hospitalService.updateHospitalService(id, {
    email,
    name,
    phoneNo,
    address,
  });

  logger.info(
    {
      event: "hospital.updated",
      requestId: res.locals.requestId,
      hospitalId: id,
    },
    "HOSPITAL UPDATED",
  );

  return res.status(200).json({
    status: "success",
    data: {
      hospital,
      message: "Hospital updated successfully",
    },
  });
});

// based on only name for now no city and other filters like paginationa and filtering also to add area wise search feature later
export const searchHospital = asyncHandler(async (req, res, next) => {
  const query = req.query;

  const hospitals = await hospitalService.searchHospitalService(query);

  return res.status(200).json({
    status: "success",
    data: {
      hospitals,
      message: "Hospitals found successfully",
    },
  });
});
