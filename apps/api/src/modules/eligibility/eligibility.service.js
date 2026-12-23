import AppError from "../../utils/appError.js";
import {
  getUserData,
  getDonationData,
  findUserById,
  createHealthScreeningRepository,
  findUsersWithLatestDonationRepository,
} from "./eligibility.repository.js";
import { evaluateScreeningRules } from "./eligibility.rules.js";
import * as NotificationService from "../notifications/notification.service.js";
import { NotificationType } from "../notifications/notification.constants.js";

const DONATION_INTERVALS = {
  WHOLE_BLOOD: 90,
  PLASMA: 28,
  PLATELETS: 14,
  DOUBLE_RED_CELLS: 112,
};

export const checkEligibilityService = async (userId) => {
  const userData = await getUserData(userId);

  if (!userData) {
    throw new AppError("User data not found", 404);
  }

  const donationData = await getDonationData(userId);

  if (!donationData) {
    return {
      eligible: true,
      nextEligibleDate: null,
      reasons: [],
    };
  }

  const componentType = donationData.bloodUnits[0]?.componentType;

  const interval = DONATION_INTERVALS[componentType] ?? 90;

  const lastDonationDate = new Date(donationData.donationDate);

  const nextEligibleDate = new Date(lastDonationDate);

  nextEligibleDate.setDate(nextEligibleDate.getDate() + interval);

  const today = new Date();

  if (today < nextEligibleDate) {
    return {
      eligible: false,
      nextEligibleDate,
      reasons: [
        `You can donate again after ${nextEligibleDate.toDateString()}.`,
      ],
    };
  }

  return {
    eligible: true,
    nextEligibleDate: null,
    reasons: [],
  };
};

export const submitScreeningService = async (userId, screeningData) => {
  const userExists = await findUserById(userId);

  if (!userExists) {
    throw new AppError("User not found", 404);
  }

  const screeningResult = evaluateScreeningRules(screeningData);

  await createHealthScreeningRepository({
    userId,
    ...screeningData,
    eligible: screeningResult.eligible,
  });

  return screeningResult;
};

export const sendEligibilityReminderService = async () => {
  const donations = await findUsersWithLatestDonationRepository();

  const processedUsers = new Set();

  const today = new Date();

  for (const donation of donations) {
    if (processedUsers.has(donation.userId)) {
      continue;
    }

    processedUsers.add(donation.userId);

    const componentType =
      donation.bloodUnits[0]?.componentType ?? "WHOLE_BLOOD";

    const interval = DONATION_INTERVALS[componentType] ?? 90;

    const nextEligibleDate = new Date(donation.donationDate);

    nextEligibleDate.setDate(nextEligibleDate.getDate() + interval);

    if (
      nextEligibleDate.getFullYear() === today.getFullYear() &&
      nextEligibleDate.getMonth() === today.getMonth() &&
      nextEligibleDate.getDate() === today.getDate()
    ) {
      await NotificationService.send({
        type: NotificationType.REMINDER,

        recipient: {
          userId: donation.userId,
        },

        payload: {
          nextEligibleDate,
        },
      });
    }
  }
};
