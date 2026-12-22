import * as appointmentRepository from "./appointment.repository.js";
import AppError from "../../utils/appError.js";
import prisma from "../../db.js";
import { checkEligibilityService } from "../eligibility/eligibility.service.js";
import { logger } from "../../utils/logger.js";
import * as NotificationService from "../notifications/notification.service.js";
import { NotificationType } from "../notifications/notification.constants.js";

export const bookAppointmentService = async (data) => {
  const { userId, hospitalId, appointmentDate, appointmentTime } = data;

  const hospitalExists = await appointmentRepository.hospitalExists(hospitalId);
  if (!hospitalExists) {
    throw new AppError("Hospital does not exist", 404);
  }

  // Business rule: only eligible donors may book a donation appointment.
  const eligibility = await checkEligibilityService(userId);
  if (!eligibility.eligible) {
    const reason =
      (eligibility.reasons && eligibility.reasons.length > 0
        ? eligibility.reasons.join(" ")
        : null) ||
      (eligibility.nextEligibleDate
        ? `You can donate again after ${new Date(
            eligibility.nextEligibleDate,
          ).toDateString()}.`
        : "You are not currently eligible to donate.");
    throw new AppError(reason, 400);
  }

  // const hospitalVerified =
  //   await appointmentRepository.checkHospitalVerification(hospitalId);
  // if (!hospitalVerified) {
  //   throw new AppError("Hospital is not verified", 403);
  // }

  const now = new Date();
  // appointmentDate arrives as UTC midnight of the requested calendar date
  // (zod: new Date("YYYY-MM-DD")) and appointmentTime as 1970-01-01T<HH:MM>Z.
  // Read the calendar and time components off those UTC values, then rebuild a
  // LOCAL datetime from them. The previous setHours(...) version mixed a UTC
  // date with local hours, which shifted this check by a whole day on any
  // server running west of UTC.
  const requestedDateTime = new Date(
    appointmentDate.getUTCFullYear(),
    appointmentDate.getUTCMonth(),
    appointmentDate.getUTCDate(),
    appointmentTime.getUTCHours(),
    appointmentTime.getUTCMinutes(),
  );
  if (requestedDateTime < now) {
    throw new AppError(
      "Appointment date and time cannot be in the past or yesterday",
      400,
    );
  }

  // Business rule: a user can only have ONE active (BOOKED/CONFIRMED)
  // appointment at a time, regardless of date, and a slot cannot be double-booked.
  // Run both checks and the insert inside a serializable transaction so concurrent
  // booking attempts cannot both succeed.
  let appointment;
  try {
    appointment = await prisma.$transaction(
      async (tx) => {
        const activeAppointment = await tx.appointment.findFirst({
          where: {
            userId,
            status: { in: ["BOOKED", "CONFIRMED"] },
          },
        });
        if (activeAppointment) {
          throw new AppError(
            "You already have an active appointment. Complete or cancel it before booking another one.",
            409,
          );
        }

        const slotConflict = await tx.appointment.findFirst({
          where: {
            hospitalId,
            appointmentDate,
            appointmentTime,
            status: { in: ["BOOKED", "CONFIRMED"] },
          },
        });
        if (slotConflict) {
          throw new AppError(
            "This time slot is already fully booked at this hospital",
            409,
          );
        }

        return await tx.appointment.create({
          data: {
            userId,
            hospitalId,
            appointmentDate,
            appointmentTime,
            status: "BOOKED",
          },
          include: {
            hospital: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    // A serializable write conflict means another request took the slot.
    if (
      error &&
      (error.code === "P2034" ||
        String(error.message).includes("TransactionWriteConflict") ||
        String(error.message).includes("could not serialize"))
    ) {
      throw new AppError(
        "This time slot is already fully booked at this hospital",
        409,
      );
    }
    throw error;
  }

  // await NotificationService.send({
  //   type: NotificationType.APPOINTMENT_BOOKED,

  //   recipient: {
  //     userId: appointment.userId,
  //   },

  //   payload: {
  //     hospitalName: appointment.hospital.name,
  //     appointmentDate: appointment.appointmentDate,
  //     appointmentTime: appointment.appointmentTime,
  //   },
  // });

  return appointment;
};

export const getMyAppointmentsService = async (userId, role, page = 1, limit = 10, status) => {
  if (role !== "USER") {
    throw new AppError("You do not have permission to view these appointments", 403);
  }
  return await appointmentRepository.findAppointmentsPaginated(userId, page, limit, status);
};

export const getAppointmentByIdService = async (id, actorId, role) => {
  const appointment =
    await appointmentRepository.findAppointmentByIdRepository(id);
  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  if (role === "USER" && appointment.userId === actorId) {
    return appointment;
  }
  if (role === "HOSPITAL" && appointment.hospitalId === actorId) {
    return appointment;
  }

  throw new AppError(
    "You do not have permission to view this appointment",
    403,
  );
};

export const cancelAppointmentService = async (
  appointmentId,
  actorId,
  role,
) => {
  const appointment =
    await appointmentRepository.findAppointmentByIdRepository(appointmentId);
  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  if (
    !(role === "USER" && appointment.userId === actorId) &&
    !(role === "HOSPITAL" && appointment.hospitalId === actorId)
  ) {
    throw new AppError(
      "You do not have permission to cancel this appointment",
      403,
    );
  }

  if (appointment.status === "COMPLETED" || appointment.status === "NO_SHOW") {
    throw new AppError(
      "Cannot cancel an appointment that has already concluded",
      400,
    );
  }

  // await NotificationService.send({
  //   type: NotificationType.APPOINTMENT_CANCELED,

  //   recipient: {
  //     userId: appointment.userId,
  //   },

  //   payload: {
  //     hospitalName: appointment.hospital.name,
  //     appointmentDate: appointment.appointmentDate,
  //     appointmentTime: appointment.appointmentTime,
  //   },
  // });

  return await appointmentRepository.cancelAppointmentRepository(appointmentId);
};

export const confirmAppointmentService = async (appointmentId, hospitalId) => {
  const appointment =
    await appointmentRepository.findAppointmentByIdRepository(appointmentId);
  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }
  if (appointment.hospitalId !== hospitalId) {
    throw new AppError(
      "You do not have permission to manage this appointment",
      403,
    );
  }
  if (appointment.status !== "BOOKED") {
    throw new AppError(
      `Cannot confirm an appointment that is currently ${appointment.status}`,
      400,
    );
  }

  const updatedAppointment =
    await appointmentRepository.confirmAppointmentRepository(appointmentId);

  // await NotificationService.send({
  //   type: NotificationType.APPOINTMENT_CONFIRMED,

  //   recipient: {
  //     userId: appointment.userId,
  //   },

  //   payload: {
  //     hospitalName: appointment.hospital.name,
  //     appointmentDate: appointment.appointmentDate,
  //     appointmentTime: appointment.appointmentTime,
  //   },
  // });

  return updatedAppointment;
};

export const markNoShowService = async (appointmentId, hospitalId) => {
  const appointment =
    await appointmentRepository.findAppointmentByIdRepository(appointmentId);
  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }
  if (appointment.hospitalId !== hospitalId) {
    throw new AppError(
      "You do not have permission to manage this appointment",
      403,
    );
  }
  if (appointment.status !== "CONFIRMED") {
    throw new AppError(
      "Only confirmed appointments can be marked as no-show",
      400,
    );
  }

  // await NotificationService.send({
  //   type: NotificationType.NO_SHOW,

  //   recipient: {
  //     userId: appointment.userId,
  //   },

  //   payload: {
  //     hospitalName: appointment.hospital.name,
  //   },
  // });

  return await appointmentRepository.markNoShowRepository(appointmentId);
};

export const completeAppointmentService = async (appointmentId, hospitalId) => {
  const appointment =
    await appointmentRepository.findAppointmentByIdRepository(appointmentId);
  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }
  if (appointment.hospitalId !== hospitalId) {
    throw new AppError(
      "You do not have permission to manage this appointment",
      403,
    );
  }
  if (appointment.status !== "CONFIRMED") {
    throw new AppError("Only confirmed appointments can be completed", 400);
  }

  // await NotificationService.send({
  //   type: NotificationType.COMPLETED,

  //   recipient: {
  //     userId: appointment.userId,
  //   },

  //   payload: {
  //     hospitalName: appointment.hospital.name,
  //     donationDate: appointment.appointmentDate,
  //   },
  // });

  return await appointmentRepository.completeAppointmentRepository(
    appointmentId,
  );
};

export const sendAppointmentReminderService = async () => {
  const now = new Date();

  const next24Hours = new Date(now);
  next24Hours.setHours(next24Hours.getHours() + 24);

  const upcomingAppointments =
    await appointmentRepository.findUpcomingAppointments(now, next24Hours);

  // One line per batch, not per appointment — hot loop would spam scheduler logs.
  let remindersSent = 0;
  for (const appointment of upcomingAppointments) {
    try {
      await NotificationService.send({
        type: NotificationType.REMINDER,

        recipient: {
          userId: appointment.userId,
        },

        payload: {
          hospitalName: appointment.hospital.name,
          appointmentDate: appointment.appointmentDate,
          appointmentTime: appointment.appointmentTime,
        },
      });

      await appointmentRepository.markAppointmentReminderSent(appointment.id);
      remindersSent += 1;
    } catch (error) {
      logger.error(
        {
          event: "scheduler.reminder_failed",
          appointmentId: appointment.id,
          error,
        },
        "APPOINTMENT REMINDER FAILED",
      );
    }
  }

  logger.info(
    {
      event: "scheduler.appointment_reminders_sent",
      checked: upcomingAppointments.length,
      remindersSent,
    },
    "APPOINTMENT REMINDERS SENT",
  );
};

export const getMyAppointmentsHospitalService = async (hospitalId, page = 1, limit = 10, status) => {
  const data = await appointmentRepository.getHospitalAppointmentsPaginated(hospitalId, page, limit, status);

  return data;
};

export const getHospitalAppointmentByIdService = async (
  appointmentId,
  hospitalId,
) => {
  const appointment =
    await appointmentRepository.findHospitalAppointmentById(
      hospitalId,
      appointmentId,
    );

  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  return appointment;
};
