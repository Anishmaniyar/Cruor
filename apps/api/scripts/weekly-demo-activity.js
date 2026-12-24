import bcrypt from "bcrypt";
import prisma from "../src/db.js";

// ─────────────────────────────────────────────────────────────────────────────
// Weekly Demo Activity Generator
// Generates realistic, interconnected demo activity for donors and hospitals.
// Safe to rerun — uses deterministic IDs and upsert for idempotency.
// ─────────────────────────────────────────────────────────────────────────────

if (
  process.env.NODE_ENV === "production" &&
  process.env.WEEKLY_DEMO_ALLOWED !== "true"
) {
  throw new Error(
    "Production weekly demo activity is blocked. Set WEEKLY_DEMO_ALLOWED=true to allow.",
  );
}

const DEMO_PASSWORD = "Demo@1234";
const ROTATING_HOSPITALS_COUNT = 5;
const NEW_CAMPAIGNS_PER_HOSPITAL = 1;
const NEW_APPOINTMENTS_PER_WEEK = 10;
const NEW_DONATIONS_PER_WEEK = 8;
const NEW_REQUESTS_PER_WEEK = 6;
const NEW_TRANSFERS_PER_WEEK = 3;

// Demo data identification: all weekly-generated IDs use this prefix.
const PREFIX = "weekly-";

const now = new Date();

function dateOnly(offsetDays) {
  const date = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date;
}

function timeOnly(hours, minutes = 0) {
  return new Date(Date.UTC(1970, 0, 1, hours, minutes, 0));
}

function isoDateTime(offsetDays, hours = 10, minutes = 0) {
  const date = dateOnly(offsetDays);
  date.setUTCHours(hours, minutes, 0, 0);
  return date;
}

const donorHash = await bcrypt.hash(DEMO_PASSWORD, 10);
const hospitalHash = await bcrypt.hash(DEMO_PASSWORD, 10);

// ─────────────────────────────────────────────────────────────────────────────
// Helper upsert functions (idempotent, deterministic IDs)
// ─────────────────────────────────────────────────────────────────────────────

async function upsertDemoUser(data) {
  return prisma.user.upsert({
    where: { email: data.email },
    update: {
      name: data.name,
      passwordHash: donorHash,
      phoneNo: data.phoneNo,
      dateOfBirth: data.dateOfBirth,
      gender: data.gender,
      bloodGroup: data.bloodGroup,
      address: data.address,
      role: "USER",
    },
    create: {
      id: data.id,
      name: data.name,
      email: data.email,
      passwordHash: donorHash,
      phoneNo: data.phoneNo,
      dateOfBirth: data.dateOfBirth,
      gender: data.gender,
      bloodGroup: data.bloodGroup,
      address: data.address,
      role: "USER",
    },
  });
}

async function upsertDemoHospital(data) {
  return prisma.hospital.upsert({
    where: { email: data.email },
    update: {
      name: data.name,
      passwordHash: hospitalHash,
      phoneNo: data.phoneNo,
      address: data.address,
      registrationId: data.registrationId,
      role: "HOSPITAL",
    },
    create: {
      id: data.id,
      name: data.name,
      email: data.email,
      passwordHash: hospitalHash,
      phoneNo: data.phoneNo,
      address: data.address,
      registrationId: data.registrationId,
      role: "HOSPITAL",
    },
  });
}

async function upsertDemoAppointment(data, userId, hospitalId) {
  const payload = {
    userId,
    hospitalId,
    appointmentDate: data.date,
    appointmentTime: data.time,
    status: data.status,
  };
  return prisma.appointment.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

async function upsertDemoDonation(data, userId, hospitalId) {
  const payload = {
    userId,
    hospitalId,
    appointmentId: data.appointmentId ?? null,
    campaignRegistrationId: data.campaignRegistrationId ?? null,
    donationDate: data.date,
    bloodGroup: data.bloodGroup,
    volume: data.volume,
    status: data.status,
  };
  return prisma.donation.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload, createdAt: data.createdAt ?? now },
  });
}

async function upsertDemoBloodUnit(data, donorId, hospitalId) {
  const payload = {
    donationId: data.donationId,
    donorId,
    hospitalId,
    bloodGroup: data.bloodGroup,
    componentType: data.componentType,
    collectionDate: data.collectionDate,
    expirationDate: data.expirationDate,
    volume: data.volume,
    storageLocation: data.storageLocation,
    currentStatus: data.currentStatus,
  };
  return prisma.bloodUnit.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

async function upsertDemoCampaign(data, hospitalId) {
  const payload = {
    hospitalId,
    campName: data.campName,
    description: data.description,
    address: data.address,
    campaignDate: data.date,
    startTime: data.startTime,
    endTime: data.endTime,
    targetDonors: data.targetDonors,
    status: data.status,
  };
  return prisma.campaign.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

async function upsertDemoRegistration(data, userId, campaignId) {
  const payload = {
    userId,
    campaignId,
    status: data.status ?? "REGISTERED",
    registeredAt: data.registeredAt ?? now,
  };
  return prisma.campaignRegistration.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

async function upsertDemoBloodRequest(data, hospitalId) {
  const payload = {
    requestingHospitalId: hospitalId,
    bloodGroup: data.bloodGroup,
    unitsRequired: data.unitsRequired,
    priority: data.priority,
    reason: data.reason,
    status: data.status,
    createdAt: data.createdAt ?? now,
  };
  return prisma.bloodRequest.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

async function upsertDemoResponse(data, requestId, hospitalId) {
  const payload = {
    bloodRequestId: requestId,
    respondingHospitalId: hospitalId,
    status: data.status,
    notes: data.notes ?? null,
  };
  return prisma.bloodRequestResponse.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

async function upsertDemoTransfer(data, requestId, sourceId, destinationId) {
  const payload = {
    requestId,
    sourceHospitalId: sourceId,
    destinationHospitalId: destinationId,
    unitsTransferred: data.unitsTransferred,
    status: data.status,
    dispatchedAt: data.dispatchedAt ?? null,
    receivedAt: data.receivedAt ?? null,
    completedAt: data.completedAt ?? null,
    notes: data.notes ?? null,
    createdAt: data.createdAt ?? now,
  };
  return prisma.bloodTransfer.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

async function upsertDemoTransferUnit(transferId, bloodUnitId) {
  return prisma.transferBloodUnit.upsert({
    where: { transferId_bloodUnitId: { transferId, bloodUnitId } },
    update: {},
    create: { transferId, bloodUnitId },
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Main weekly activity generator
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  const weekNumber = getWeekNumber(now);
  const executionId = `weekly-${weekNumber}`;

  console.log(`[Weekly Demo Activity] Execution ID: ${executionId}`);
  console.log(`[Weekly Demo Activity] Week: ${weekNumber}`);
  console.log(`[Weekly Demo Activity] Date: ${now.toISOString()}`);

  // ───────── 1. Fetch existing demo data ─────────
  // Demo data is identifiable by ID prefix (seed-* from initial seed,
  // weekly-* from weekly generator) or @demo.cruor.app email domain.
  const demoUsers = await prisma.user.findMany({
    where: {
      OR: [
        { id: { startsWith: "seed-" } },
        { id: { startsWith: "weekly-" } },
        { email: { contains: "@demo.cruor.app" } },
      ],
    },
  });
  const demoHospitals = await prisma.hospital.findMany({
    where: {
      OR: [
        { id: { startsWith: "seed-" } },
        { id: { startsWith: "weekly-" } },
        { email: { contains: "@demo.cruor.app" } },
      ],
    },
  });

  if (demoUsers.length === 0 || demoHospitals.length === 0) {
    console.log(
      "[Weekly Demo Activity] No demo users or hospitals found. Run the initial seed first (db:seed).",
    );
    console.log("[Weekly Demo Activity] Skipping activity generation.");
    return;
  }

  console.log(
    `[Weekly Demo Activity] Found ${demoUsers.length} demo users and ${demoHospitals.length} demo hospitals.`,
  );

  // ───────── 2. Select 5 rotating hospitals ─────────
  const hospitalIndex = weekNumber % demoHospitals.length;
  const selectedHospitals = [];
  for (let i = 0; i < ROTATING_HOSPITALS_COUNT; i++) {
    selectedHospitals.push(
      demoHospitals[(hospitalIndex + i) % demoHospitals.length],
    );
  }

  console.log(
    `[Weekly Demo Activity] Selected ${selectedHospitals.length} hospitals for this week:`,
    selectedHospitals.map((h) => h.name).join(", "),
  );

  // ───────── 3. Hospital activity: Create campaigns ─────────
  const campaignTemplates = [
    {
      name: "Community Blood Drive",
      description: "Weekly community blood donation drive.",
      targetDonors: 50,
    },
    {
      name: "Corporate Donor Camp",
      description: "Workplace blood donation camp.",
      targetDonors: 40,
    },
    {
      name: "Emergency Stock Replenishment",
      description: "Urgent drive to replenish low blood stock.",
      targetDonors: 30,
    },
  ];

  let newCampaigns = 0;
  selectedHospitals.forEach((hospital, idx) => {
    const tmpl = campaignTemplates[idx % campaignTemplates.length];
    const dateOffset = 7 + idx * 3;
    const status = idx % 3 === 0 ? "CREATED" : "ACTIVE";

    const campaignId = `${PREFIX}camp-${weekNumber}-${hospital.id.split("-").pop()}`;
    await upsertDemoCampaign(
      {
        id: campaignId,
        hospital: hospital.id,
        campName: `${hospital.name} - ${tmpl.name} (Week ${weekNumber})`,
        description: tmpl.description,
        address: hospital.address,
        date: dateOnly(dateOffset),
        startTime: timeOnly(9, 0),
        endTime: timeOnly(16, 0),
        targetDonors: tmpl.targetDonors,
        status,
      },
      hospital.id,
    );
    newCampaigns++;
  });

  // ───────── 4. Donor activity: Book appointments ─────────
  // Select demo donors who are eligible (90 days since last whole blood donation)
  const eligibleDonors = [];
  for (const user of demoUsers) {
    const lastDonation = await prisma.donation.findFirst({
      where: { userId: user.id, status: "COMPLETED" },
      orderBy: { donationDate: "desc" },
      select: { donationDate: true, bloodUnits: { select: { componentType: true } } },
    });

    let eligible = true;
    if (lastDonation) {
      const componentType =
        lastDonation.bloodUnits?.[0]?.componentType ?? "WHOLE_BLOOD";
      const interval =
        componentType === "PLASMA"
          ? 28
          : componentType === "PLATELETS"
          ? 14
          : 90;
      const nextEligible = new Date(lastDonation.donationDate);
      nextEligible.setDate(nextEligible.getDate() + interval);
      if (now < nextEligible) {
        eligible = false;
      }
    }

    if (eligible) {
      eligibleDonors.push(user);
    }
  }

  console.log(
    `[Weekly Demo Activity] ${eligibleDonors.length} eligible donors found.`,
  );

  let newAppointments = 0;
  for (let i = 0; i < Math.min(NEW_APPOINTMENTS_PER_WEEK, eligibleDonors.length); i++) {
    const user = eligibleDonors[i];
    const hospital = selectedHospitals[i % selectedHospitals.length];

    // Check for existing active appointment
    const activeAppt = await prisma.appointment.findFirst({
      where: { userId: user.id, status: { in: ["BOOKED", "CONFIRMED"] } },
    });
    if (activeAppt) continue;

    // Find an available slot at this hospital (next 14 days, avoid conflicts)
    let booked = false;
    for (let dayOffset = 1; dayOffset <= 14 && !booked; dayOffset++) {
      const apptDate = dateOnly(dayOffset);
      for (let hour = 9; hour <= 16 && !booked; hour++) {
        const apptTime = timeOnly(hour, 0);
        const conflict = await prisma.appointment.findFirst({
          where: {
            hospitalId: hospital.id,
            appointmentDate: apptDate,
            appointmentTime: apptTime,
            status: { in: ["BOOKED", "CONFIRMED"] },
          },
        });
        if (!conflict) {
          const apptId = `${PREFIX}appt-${weekNumber}-${user.id.split("-").pop()}-${dayOffset}`;
          await upsertDemoAppointment(
            {
              id: apptId,
              user: user.id,
              hospital: hospital.id,
              date: apptDate,
              time: apptTime,
              status: "BOOKED",
            },
            user.id,
            hospital.id,
          );
          newAppointments++;
          booked = true;
        }
      }
    }
  }

  // ───────── 5. Complete some past confirmed appointments as donations ─────────
  const confirmedAppts = await prisma.appointment.findMany({
    where: {
      status: "CONFIRMED",
      userId: { in: demoUsers.map((u) => u.id) },
      appointmentDate: { lt: now },
    },
    take: NEW_DONATIONS_PER_WEEK,
  });

  let newDonations = 0;
  const newlyCreatedBloodUnits = [];

  for (const appt of confirmedAppts) {
    const existingDonation = await prisma.donation.findFirst({
      where: { appointmentId: appt.id },
    });
    if (existingDonation) continue;

    const user = demoUsers.find((u) => u.id === appt.userId);
    const hospital = demoHospitals.find((h) => h.id === appt.hospitalId);

    const donId = `${PREFIX}don-${weekNumber}-${appt.id.split("-").pop()}`;
    await upsertDemoDonation(
      {
        id: donId,
        userId: appt.userId,
        hospitalId: appt.hospitalId,
        appointmentId: appt.id,
        date: appt.appointmentDate,
        bloodGroup: user.bloodGroup,
        volume: 450,
        status: "COMPLETED",
        createdAt: isoDateTime(
          Math.floor(
            (appt.appointmentDate.getTime() - now.getTime()) / 86400000,
          ),
          11,
          0,
        ),
      },
      appt.userId,
      appt.hospitalId,
    );

    // Create blood unit (42-day shelf life)
    const unitId = `${PREFIX}unit-${weekNumber}-${appt.id.split("-").pop()}`;
    const collectionDate = appt.appointmentDate;
    const expirationDate = new Date(collectionDate);
    expirationDate.setDate(expirationDate.getDate() + 42);

    await upsertDemoBloodUnit(
      {
        id: unitId,
        donationId: donId,
        donorId: appt.userId,
        hospitalId: appt.hospitalId,
        bloodGroup: user.bloodGroup,
        componentType: "Whole Blood",
        collectionDate,
        expirationDate,
        volume: 450,
        storageLocation: "Cold Room - Shelf 1",
        currentStatus: "AVAILABLE",
      },
      appt.userId,
      appt.hospitalId,
    );

    newlyCreatedBloodUnits.push({
      id: unitId,
      donorId: appt.userId,
      hospitalId: appt.hospitalId,
      bloodGroup: user.bloodGroup,
      currentStatus: "AVAILABLE",
    });

    newDonations++;
  }

  // ───────── 6. Hospital activity: Blood requests ─────────
  const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const priorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
  let newRequests = 0;

  for (let i = 0; i < NEW_REQUESTS_PER_WEEK; i++) {
    const hospital = selectedHospitals[i % selectedHospitals.length];
    const bg = bloodGroups[i % bloodGroups.length];

    // Check if hospital already has an OPEN request for this blood group
    const existingOpen = await prisma.bloodRequest.findFirst({
      where: {
        requestingHospitalId: hospital.id,
        bloodGroup: bg,
        status: "OPEN",
      },
    });
    if (existingOpen) continue;

    const reqId = `${PREFIX}req-${weekNumber}-${i + 1}`;
    await upsertDemoBloodRequest(
      {
        id: reqId,
        hospitalId: hospital.id,
        bloodGroup: bg,
        unitsRequired: 1 + (i % 4),
        priority: priorities[i % priorities.length],
        reason: `Weekly demo request ${i + 1} for ${bg}`,
        status: "OPEN",
        createdAt: isoDateTime(-i, 10, 0),
      },
      hospital.id,
    );
    newRequests++;
  }

  // ───────── 7. Offers (responses) from other hospitals ─────────
  let newResponses = 0;
  const acceptedResponses = [];

  const openRequests = await prisma.bloodRequest.findMany({
    where: { status: "OPEN" },
  });

  for (const req of openRequests) {
    const respondingHospitals = demoHospitals.filter(
      (h) => h.id !== req.requestingHospitalId,
    ).slice(0, 2);

    for (const rh of respondingHospitals) {
      // Check if this hospital already responded
      const existingResp = await prisma.bloodRequestResponse.findFirst({
        where: {
          bloodRequestId: req.id,
          respondingHospitalId: rh.id,
        },
      });
      if (existingResp) continue;

      // Check if responding hospital has available units
      const availableUnits = await prisma.bloodUnit.count({
        where: {
          hospitalId: rh.id,
          bloodGroup: req.bloodGroup,
          currentStatus: "AVAILABLE",
          expirationDate: { gte: new Date() },
        },
      });
      if (availableUnits < 1) continue;

      const respId = `${PREFIX}resp-${weekNumber}-${req.id.split("-").pop()}-${rh.id.split("-").pop()}`;
      const status = Math.random() > 0.3 ? "ACCEPTED" : "REJECTED";

      await upsertDemoResponse(
        {
          id: respId,
          status,
          notes:
            status === "ACCEPTED"
              ? "Units available for dispatch."
              : "Insufficient inventory.",
        },
        req.id,
        rh.id,
      );

      if (status === "ACCEPTED") {
        acceptedResponses.push({
          requestId: req.id,
          hospitalId: rh.id,
          requestingHospitalId: req.requestingHospitalId,
          bloodGroup: req.bloodGroup,
          unitsRequired: req.unitsRequired,
        });
      }
      newResponses++;
    }
  }

  // ───────── 8. Transfers from accepted offers ─────────
  let newTransfers = 0;
  const transferUnits = [];

  for (let i = 0; i < Math.min(NEW_TRANSFERS_PER_WEEK, acceptedResponses.length); i++) {
    const ar = acceptedResponses[i];
    const req = openRequests.find((r) => r.id === ar.requestId);
    if (!req) continue;

    const status =
      ["PENDING", "DISPATCHED", "RECEIVED", "COMPLETED", "CANCELLED"][i % 5];
    const dispatchedAt = status !== "PENDING" ? isoDateTime(-2, 10, 0) : null;
    const receivedAt = ["RECEIVED", "COMPLETED"].includes(status)
      ? isoDateTime(-1, 14, 0)
      : null;
    const completedAt = status === "COMPLETED"
      ? isoDateTime(-1, 15, 0)
      : null;

    // Find available blood units at the source hospital matching the request's blood group
    const sourceUnits = await prisma.bloodUnit.findMany({
      where: {
        hospitalId: ar.hospitalId,
        bloodGroup: ar.bloodGroup,
        currentStatus: "AVAILABLE",
        expirationDate: { gte: new Date() },
      },
      take: ar.unitsRequired,
    });

    if (sourceUnits.length === 0) continue;

    const transferId = `${PREFIX}transfer-${weekNumber}-${i + 1}`;

    // Update unit statuses
    for (let u = 0; u < sourceUnits.length; u++) {
      const unitStatus = u === 0 ? "RESERVED" : u === 1 ? "TRANSFERRED" : "USED";
      await prisma.bloodUnit.update({
        where: { id: sourceUnits[u].id },
        data: { currentStatus: unitStatus },
      });
      transferUnits.push({
        transferId,
        bloodUnitId: sourceUnits[u].id,
      });
    }

    await upsertDemoTransfer(
      {
        id: transferId,
        requestId: ar.requestId,
        sourceHospitalId: ar.hospitalId,
        destinationHospitalId: ar.requestingHospitalId,
        unitsTransferred: sourceUnits.length,
        status,
        dispatchedAt,
        receivedAt,
        completedAt,
        notes: `Weekly demo transfer ${i + 1} for ${ar.bloodGroup}.`,
        createdAt: isoDateTime(-(i * 3), 8, 0),
      },
      ar.requestId,
      ar.hospitalId,
      ar.requestingHospitalId,
    );
    newTransfers++;
  }

  for (const tu of transferUnits) {
    await upsertDemoTransferUnit(tu.transferId, tu.bloodUnitId);
  }

  // ───────── 9. Notifications ─────────
  let newNotifications = 0;

  // Campaign created notifications
  selectedHospitals.forEach((hospital) => {
    void prisma.notification.create({
      data: {
        hospitalId: hospital.id,
        title: "New Campaign Created",
        message: `A new campaign has been created at ${hospital.name} for this week.`,
        type: "CAMPAIGN_REMINDER",
        priority: "MEDIUM",
        status: "SENT",
        isRead: false,
      },
    });
    newNotifications++;
  });

  // Appointment booked notifications
  for (let i = 0; i < newAppointments; i++) {
    // Find the appointment created this week
    void prisma.notification.create({
      data: {
        userId: eligibleDonors[i]?.id,
        title: "Appointment Booked",
        message: "Your blood donation appointment has been booked successfully.",
        type: "APPOINTMENT_BOOKED",
        priority: "MEDIUM",
        status: "SENT",
        isRead: false,
      },
    });
    newNotifications++;
  }

  // Donation completed notifications
  for (let i = 0; i < newDonations; i++) {
    void prisma.notification.create({
      data: {
        userId: demoUsers[i]?.id,
        title: "Donation Completed",
        message: "Thank you for completing your blood donation.",
        type: "DONATION_COMPLETED",
        priority: "HIGH",
        status: "SENT",
        isRead: false,
      },
    });
    newNotifications++;
  }

  // Blood request notifications
  for (let i = 0; i < newRequests; i++) {
    const hospital = selectedHospitals[i % selectedHospitals.length];
    void prisma.notification.create({
      data: {
        hospitalId: hospital.id,
        title: "Blood Request Created",
        message: "A new blood request has been created for your hospital.",
        type: "EMERGENCY_REQUEST",
        priority: "HIGH",
        status: "SENT",
        isRead: false,
      },
    });
    newNotifications++;
  }

  // Transfer notifications
  for (let i = 0; i < newTransfers; i++) {
    void prisma.notification.create({
      data: {
        hospitalId: selectedHospitals[i % selectedHospitals.length]?.id,
        title: "Blood Transfer Updated",
        message: "A blood transfer involving your hospital has been updated.",
        type: "TRANSFER_DISPATCHED",
        priority: "MEDIUM",
        status: "SENT",
        isRead: false,
      },
    });
    newNotifications++;
  }

  // ───────── 10. Summary ─────────
  const demoFilter = {
    OR: [
      { id: { startsWith: "seed-" } },
      { id: { startsWith: "weekly-" } },
      { email: { contains: "@demo.cruor.app" } },
    ],
  };

  const counts = {
    users: await prisma.user.count({ where: demoFilter }),
    hospitals: await prisma.hospital.count({ where: demoFilter }),
    campaigns: await prisma.campaign.count({
      where: { campName: { contains: `(Week ${weekNumber})` } },
    }),
    appointments: await prisma.appointment.count({
      where: { id: { startsWith: `${PREFIX}appt-${weekNumber}` } },
    }),
    donations: await prisma.donation.count({
      where: { id: { startsWith: `${PREFIX}don-${weekNumber}` } },
    }),
    bloodUnits: await prisma.bloodUnit.count({
      where: { id: { startsWith: `${PREFIX}unit-${weekNumber}` } },
    }),
    bloodRequests: await prisma.bloodRequest.count({
      where: { id: { startsWith: `${PREFIX}req-${weekNumber}` } },
    }),
    responses: await prisma.bloodRequestResponse.count({
      where: { id: { startsWith: `${PREFIX}resp-${weekNumber}` } },
    }),
    transfers: await prisma.bloodTransfer.count({
      where: { id: { startsWith: `${PREFIX}transfer-${weekNumber}` } },
    }),
    notifications: await prisma.notification.count({
      where: {
        OR: [
          { title: { contains: `Week ${weekNumber}` } },
          { title: { contains: "New Campaign Created" } },
          { title: { contains: "Appointment Booked" } },
          { title: { contains: "Donation Completed" } },
          { title: { contains: "Blood Request Created" } },
          { title: { contains: "Blood Transfer Updated" } },
        ],
      },
    }),
  };

  console.log("═════════════════════════════════════════════════════════════════");
  console.log("  WEEKLY DEMO ACTIVITY - COMPLETE");
  console.log("═════════════════════════════════════════════════════════════════");
  console.log(`  Execution ID: ${executionId}`);
  console.log(`  New campaigns:   ${newCampaigns}`);
  console.log(`  New appointments: ${newAppointments}`);
  console.log(`  New donations:   ${newDonations}`);
  console.log(`  New blood units:  ${counts.bloodUnits}`);
  console.log(`  New requests:     ${newRequests}`);
  console.log(`  New responses:    ${newResponses}`);
  console.log(`  New transfers:    ${newTransfers}`);
  console.log(`  New notifications: ${newNotifications}`);
  console.log("═════════════════════════════════════════════════════════════════");
}

async function run() {
  try {
    await main();
  } catch (error) {
    console.error("Weekly demo activity failed:", error.message);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

// Helper: Get ISO week number
function getWeekNumber(date) {
  const d = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

run();
