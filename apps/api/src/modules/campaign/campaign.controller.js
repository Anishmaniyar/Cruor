import asyncHandler from "../../utils/asyncHandler.js";
import { logger } from "../../utils/logger.js";
import * as campaignService from "./campaign.service.js";

export const createCampaign = asyncHandler(async (req, res) => {
  const hospitalId = req.hospital.id;

  const campaignData = {
    ...req.body,
    hospitalName: req.hospital.name,
  };

  const campaign = await campaignService.createCampaignService(
    hospitalId,
    campaignData,
  );

  logger.info(
    {
      event: "campaign.created",
      requestId: res.locals.requestId,
      campaignId: campaign.id,
      hospitalId,
    },
    "CAMPAIGN CREATED",
  );

  return res.status(201).json({
    status: "success",
    data: {
      campaign,
    },
    message: "Campaign created successfully",
  });
});

export const updateCampaign = asyncHandler(async (req, res) => {
  const campaignId = req.params.id;
  const hospitalId = req.hospital.id;

  const campaignData = req.body;

  const campaign = await campaignService.updateCampaignService(
    hospitalId,
    campaignId,
    campaignData,
  );

  logger.info(
    {
      event: "campaign.updated",
      requestId: res.locals.requestId,
      campaignId: campaign.id,
      hospitalId,
    },
    "CAMPAIGN UPDATED",
  );

  return res.status(200).json({
    status: "success",
    data: {
      campaign,
    },
    message: "Campaign updated successfully",
  });
});

export const cancelCampaign = asyncHandler(async (req, res) => {
  const campaignId = req.params.id;
  const hospitalId = req.hospital.id;

  const campaign = await campaignService.cancelCampaignService(
    hospitalId,
    campaignId,
  );

  logger.info(
    {
      event: "campaign.cancelled",
      requestId: res.locals.requestId,
      campaignId: campaign.id,
      hospitalId,
    },
    "CAMPAIGN CANCELLED",
  );

  return res.status(200).json({
    status: "success",
    data: { campaign },
    message: "Campaign cancelled successfully",
  });
});

export const viewCampaign = asyncHandler(async (req, res) => {
  const campaigns = await campaignService.getCampaignService();

  return res.status(200).json({
    status: "success",
    results: campaigns.length,
    data: campaigns,
  });
});

export const viewCampaignById = asyncHandler(async (req, res) => {
  const campaignId = req.params.id;

  const campaign = await campaignService.getCampaignByIdService(campaignId);

  return res.status(200).json({
    status: "success",
    data: campaign,
  });
});

export const viewHospitalCampaignById = asyncHandler(async (req, res) => {
  const campaignId = req.params.id;
  const hospitalId = req.hospital.id;

  const campaign = await campaignService.getHospitalCampaignByIdService(
    hospitalId,
    campaignId,
  );

  return res.status(200).json({
    status: "success",
    data: campaign,
  });
});

export const registerCampaign = asyncHandler(async (req, res) => {
  const campaignId = req.params.id;

  const userId = req.user.id;

  const campaignRegistration = await campaignService.registerCampaignService(
    userId,
    campaignId,
  );

  logger.info(
    {
      event: "campaign.registration_created",
      requestId: res.locals.requestId,
      registrationId: campaignRegistration.id,
      campaignId,
      userId,
    },
    "CAMPAIGN REGISTRATION CREATED",
  );

  return res.status(200).json({
    status: "success",
    data: campaignRegistration,
  });
});

export const cancelRegistration = asyncHandler(async (req, res) => {
  const campaignId = req.params.id;

  const userId = req.user.id;

  const cancelRegistration = await campaignService.cancelRegistrationService(
    userId,
    campaignId,
  );

  logger.info(
    {
      event: "campaign.registration_cancelled",
      requestId: res.locals.requestId,
      campaignId,
      userId,
    },
    "CAMPAIGN REGISTRATION CANCELLED",
  );

  return res.status(200).json({
    status: "success",
    message: "Registration cancelled successfully",
  });
});

export const viewMyRegistration = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const allRegistration =
    await campaignService.getMyRegistrationsService(userId);

  return res.status(200).json({
    status: "Success",
    data: {
      allRegistration,
      totalRegistrations: allRegistration.length,
    },
    message: "All registered campaign fetched successfully",
  });
});

export const viewHospitalCampaign = asyncHandler(async (req, res) => {
  const hospitalId = req.hospital.id;

  const allCampaigns =
    await campaignService.getHospitalCampaignsService(hospitalId);

  return res.status(200).json({
    status: "success",
    data: {
      allCampaigns,
      totalCampaigns: allCampaigns.length,
    },
    message: "All hospital campagins fetched successfully",
  });
});

export const viewCampaignRegistration = asyncHandler(async (req, res) => {
  const campaignId = req.params.id;

  const hospitalId = req.hospital.id;

  const allRegistrations = await campaignService.getCampaignRegistrationService(
    campaignId,
    hospitalId,
  );

  return res.status(200).json({
    status: "success",
    data: {
      totalRegistrations: allRegistrations.length,
      allRegistrations,
    },
    message: "All registrations fetched successfully",
  });
});

export const completeCampaign = asyncHandler(async (req, res) => {
  const campaignId = req.params.id;
  const hospitalId = req.hospital.id;

  const campaign = await campaignService.completeCampaignService(
    hospitalId,
    campaignId,
  );

  logger.info(
    {
      event: "campaign.completed",
      requestId: res.locals.requestId,
      campaignId: campaign.id,
      hospitalId,
    },
    "CAMPAIGN COMPLETED",
  );

  return res.status(200).json({
    status: "success",
    data: { campaign },
    message: "Campaign completed successfully",
  });
});
