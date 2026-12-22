import AppError from "../../utils/appError.js";
import asyncHandler from "../../utils/asyncHandler.js";
import { logger } from "../../utils/logger.js";
import * as appointmentService from "./appointment.service.js";

export const bookAppointment = asyncHandler(async (req, res, next) => {
  const { hospitalId, appointmentDate, appointmentTime } = req.body;
  const userId = req.user.id;

  const appointment = await appointmentService.bookAppointmentService({
    userId,
    hospitalId,
    appointmentDate,
    appointmentTime,
  });

  logger.info(
    {
      event: "appointment.booked",
      requestId: res.locals.requestId,
      appointmentId: appointment.id,
      userId,
      hospitalId,
    },
    "APPOINTMENT BOOKED",
  );

  return res.status(201).json({
    status: "success",
    message: "Booked Appointment successfully",
    data: {
      appointment,
    },
  });
});

export const getMyAppointments = asyncHandler(async (req, res, next) => {
  const userId = req.user.id;
  const role = req.user.role;
  const { page, limit, status } = req.query;

  const appointments = await appointmentService.getMyAppointmentsService(
    userId,
    role,
    parseInt(page) || 1,
    parseInt(limit) || 10,
    status,
  );

  return res.status(200).json({
    status: "success",
    message: "Appointments fetched successfully",
    data: {
      total: appointments.total,
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 10,
      appointments: appointments.appointments,
    },
  });
});

export const getAppointmentById = asyncHandler(async (req, res, next) => {
  const id = req.params.id;
  const actorId = req.user.id;
  const role = req.user.role;

  const appointment = await appointmentService.getAppointmentByIdService(
    id,
    actorId,
    role,
  );

  return res.status(200).json({
    status: "success",
    message: "Appointment fetched successfully",
    data: {
      appointment,
    },
  });
});

export const cancelAppointment = asyncHandler(async (req, res, next) => {
  const appointmentId = req.params.id;
  const actorId = req.hospital?.id ?? req.user?.id;
  const role = req.hospital ? "HOSPITAL" : req.user?.role;

  if (!actorId || !role) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const appointment = await appointmentService.cancelAppointmentService(
    appointmentId,
    actorId,
    role,
  );

  logger.info(
    {
      event: "appointment.cancelled",
      requestId: res.locals.requestId,
      appointmentId: appointment.id,
    },
    "APPOINTMENT CANCELLED",
  );

  return res.status(200).json({
    status: "success",
    message: "Appointment cancelled successfully",
    data: {
      appointment,
    },
  });
});

export const confirmAppointment = asyncHandler(async (req, res, next) => {
  const appointmentId = req.params.id;
  const hospitalId = req.hospital.id;

  const appointment = await appointmentService.confirmAppointmentService(
    appointmentId,
    hospitalId,
  );

  logger.info(
    {
      event: "appointment.confirmed",
      requestId: res.locals.requestId,
      appointmentId: appointment.id,
      hospitalId,
    },
    "APPOINTMENT CONFIRMED",
  );

  return res.status(200).json({
    status: "success",
    message: "Appointment confirmed successfully",
    data: {
      appointment,
    },
  });
});

export const markNoShow = asyncHandler(async (req, res, next) => {
  const appointmentId = req.params.id;
  const hospitalId = req.hospital.id;

  const appointment = await appointmentService.markNoShowService(
    appointmentId,
    hospitalId,
  );

  logger.info(
    {
      event: "appointment.no_show",
      requestId: res.locals.requestId,
      appointmentId: appointment.id,
      hospitalId,
    },
    "APPOINTMENT NO SHOW",
  );

  return res.status(200).json({
    status: "success",
    message: "Appointment marked as No Show successfully",
    data: {
      appointment,
    },
  });
});

export const completeAppointment = asyncHandler(async (req, res, next) => {
  const appointmentId = req.params.id;
  const hospitalId = req.hospital.id;

  const appointment = await appointmentService.completeAppointmentService(
    appointmentId,
    hospitalId,
  );

  logger.info(
    {
      event: "appointment.completed",
      requestId: res.locals.requestId,
      appointmentId: appointment.id,
      hospitalId,
    },
    "APPOINTMENT COMPLETED",
  );

  return res.status(200).json({
    status: "success",
    message: "Appointment completed successfully",
    data: {
      appointment,
    },
  });
});

export const getHospitalAppointments = asyncHandler(async (req, res, next) => {
  const hospitalId = req.hospital.id;
  const { page, limit, status } = req.query;

  const appointments =
    await appointmentService.getMyAppointmentsHospitalService(
      hospitalId,
      parseInt(page) || 1,
      parseInt(limit) || 10,
      status,
    );

  return res.status(200).json({
    status: "success",
    message: "Appointments fetched successfully",
    data: {
      total: appointments.total,
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 10,
      appointments: appointments.appointments,
    },
  });
});

export const getHospitalAppointmentById = asyncHandler(async (req, res, next) => {
  const appointmentId = req.params.id;
  const hospitalId = req.hospital.id;

  const appointment = await appointmentService.getHospitalAppointmentByIdService(
    appointmentId,
    hospitalId,
  );

  return res.status(200).json({
    status: "success",
    message: "Appointment fetched successfully",
    data: {
      appointment,
    },
  });
});
