import asyncHandler from "../../utils/asyncHandler.js";
import prisma from "../../db.js";

export const getHospitalDashboard = asyncHandler(async (req, res) => {
  const hospitalId = req.hospital.id;

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(startOfToday);
  endOfToday.setDate(endOfToday.getDate() + 1);

  const [
    hospital,
    totalAppointments,
    todayAppointments,
    bookedAppointments,
    confirmedAppointments,
    completedAppointments,
    cancelledAppointments,
    totalDonations,
    completedDonations,
    rejectedDonations,
    lastDonation,
    inventoryGroups,
    totalUnits,
    availableUnits,
    activeCampaigns,
    totalCampaignRegistrations,
    pendingRequests,
    totalRequests,
    outgoingTransfers,
    pendingTransfers,
    notifications,
  ] = await Promise.all([
    prisma.hospital.findUnique({
      where: { id: hospitalId },
      select: {
        id: true,
        name: true,
        email: true,
        phoneNo: true,
        address: true,
        registrationId: true,
      },
    }),
    prisma.appointment.count({ where: { hospitalId } }),
    prisma.appointment.count({
      where: { hospitalId, appointmentDate: { gte: startOfToday, lt: endOfToday } },
    }),
    prisma.appointment.count({ where: { hospitalId, status: "BOOKED" } }),
    prisma.appointment.count({ where: { hospitalId, status: "CONFIRMED" } }),
    prisma.appointment.count({ where: { hospitalId, status: "COMPLETED" } }),
    prisma.appointment.count({ where: { hospitalId, status: "CANCELLED" } }),
    prisma.donation.count({ where: { hospitalId } }),
    prisma.donation.count({ where: { hospitalId, status: "COMPLETED" } }),
    prisma.donation.count({ where: { hospitalId, status: "REJECTED" } }),
    prisma.donation.findFirst({
      where: { hospitalId },
      orderBy: { donationDate: "desc" },
      select: { donationDate: true },
    }),
    prisma.bloodUnit.groupBy({
      by: ["bloodGroup"],
      where: { hospitalId, currentStatus: "AVAILABLE" },
      _count: { id: true },
    }),
    prisma.bloodUnit.count({ where: { hospitalId } }),
    prisma.bloodUnit.count({ where: { hospitalId, currentStatus: "AVAILABLE" } }),
    prisma.campaign.count({ where: { hospitalId, status: "ACTIVE" } }),
    prisma.campaignRegistration.count({
      where: { campaign: { hospitalId }, status: "REGISTERED" },
    }),
    prisma.bloodRequest.count({
      where: { requestingHospitalId: { not: hospitalId }, status: "OPEN" },
    }),
    prisma.bloodRequest.count({ where: { requestingHospitalId: hospitalId } }),
    prisma.bloodTransfer.count({ where: { sourceHospitalId: hospitalId } }),
    prisma.bloodTransfer.count({
      where: { sourceHospitalId: hospitalId, status: "PENDING" },
    }),
    prisma.notification.findMany({
      where: { hospitalId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        title: true,
        message: true,
        type: true,
        priority: true,
        isRead: true,
        createdAt: true,
      },
    }),
  ]);

  res.json({
    status: "success",
    data: {
      hospital,
      appointments: {
        total: totalAppointments,
        today: todayAppointments,
        booked: bookedAppointments,
        confirmed: confirmedAppointments,
        completed: completedAppointments,
        cancelled: cancelledAppointments,
      },
      donations: {
        total: totalDonations,
        completed: completedDonations,
        rejected: rejectedDonations,
        lastDonationDate: lastDonation?.donationDate ?? null,
      },
      inventory: {
        totalUnits,
        availableUnits,
        byBloodGroup: inventoryGroups.map((g) => ({
          bloodGroup: g.bloodGroup,
          units: g._count.id,
        })),
      },
      campaigns: {
        active: activeCampaigns,
        registrations: totalCampaignRegistrations,
      },
      bloodRequests: {
        pending: pendingRequests,
        total: totalRequests,
      },
      transfers: {
        outgoing: outgoingTransfers,
        pending: pendingTransfers,
      },
      notifications,
    },
  });
});
